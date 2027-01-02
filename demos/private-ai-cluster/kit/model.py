"""Shared prompt loader and bounded local inference client. Python 3.10+."""
import hashlib
import http.client
import json
import re
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def load_skills(root=ROOT / "skills"):
    """The directory is a trusted, operator-installed allowlist. Never load code."""
    skills = {}
    for folder in sorted(root.iterdir()):
        if not folder.is_dir():
            continue
        if folder.is_symlink() or not re.fullmatch("[a-z][a-z0-9-]{0,62}", folder.name):
            raise ValueError("Invalid skill directory")
        prompt, grants = (folder / p for p in ("SKILL.md", "policy.json"))
        if any(p.is_symlink() for p in (prompt, grants)):
            raise ValueError("Refusing symlink")
        prompt_bytes, policy_bytes = prompt.read_bytes(), grants.read_bytes()
        before, header, body = prompt_bytes.decode().replace("\r\n", "\n").split("---\n", 2)
        if (before or not body.strip() or f"name: {folder.name}" not in header.splitlines()
                or not re.search(r"^description: [^\s].*$", header, re.M)):
            raise ValueError("Check the skill name and prompt")
        config = json.loads(policy_bytes)
        if (set(config) != {"revision", "output", "routes", "max_bytes", "max_tokens", "external_review"}
                or type(config["revision"]) is not int or config["revision"] < 1
                or type(config["max_bytes"]) is not int or not 1 <= config["max_bytes"] <= 4096
                or type(config["max_tokens"]) is not int or not 1 <= config["max_tokens"] <= 128
                or type(config["external_review"]) is not bool
                or not isinstance(config["output"], str) or not config["output"]
                or not isinstance(config["routes"], list)
                or not set(config["routes"]) <= {"quick", "review", "rule"} or not config["routes"]):
            raise ValueError("Invalid policy")
        if "rule" in config["routes"] and (folder.name != "match-id" or
                config["routes"] != ["rule"] or config["external_review"]):
            raise ValueError("The local ID rule runs alone")
        re.compile(config["output"])
        digest = hashlib.sha256(prompt_bytes + b"\0" + policy_bytes).hexdigest()
        skills[folder.name] = dict(config, prompt=body.strip(), digest=digest)
    return skills


def match_id(ticket):
    match = re.search(r"\bINC-[0-9]{4}\b", ticket)
    return match[0] if match else "NONE"


def infer(port, model, skill, ticket, timeout=30):
    """Only operator-chosen numeric loopback ports. No proxy, redirects or retries."""
    body = json.dumps({
        "model": model, "messages": [
            {"role": "system", "content": skill["prompt"]},
            {"role": "user", "content": ticket}],
        "temperature": 0, "seed": 41, "max_tokens": skill["max_tokens"],
        "stream": True, "stream_options": {"include_usage": True}
    })
    started = time.monotonic()
    conn = http.client.HTTPConnection("127.0.0.1", int(port), timeout=timeout)
    answer, first, usage, received, finished = "", None, {}, 0, None
    try:
        conn.request("POST", "/v1/chat/completions", body, {"Content-Type": "application/json"})
        response = conn.getresponse()
        if response.status != 200:
            raise ValueError("Model HTTP status %s" % response.status)
        while True:
            line = response.readline(65537)
            received += len(line)
            if not line or len(line) > 65536 or received > 524288 or time.monotonic() - started > timeout:
                raise ValueError("Incomplete or over-limit stream")
            if not line.startswith(b"data:"):
                continue
            data = line[5:].strip()
            if data == b"[DONE]":
                break
            chunk = json.loads(data)
            if "error" in chunk:
                raise ValueError("Worker rejected the request")
            usage = chunk.get("usage") or usage
            if chunk.get("choices"):
                if len(chunk["choices"]) != 1 or finished:
                    raise ValueError("Unexpected continuation")
                choice = chunk["choices"][0]
                if choice.get("index", 0) != 0 or choice["delta"].get("tool_calls"):
                    raise ValueError("Unsupported choice or tool request")
                token = choice["delta"].get("content") or ""
                if token and first is None:
                    first = time.monotonic() - started
                answer += token
                if choice.get("finish_reason"):
                    finished = choice["finish_reason"]
        if (not finished or first is None or len(answer) > 4096
                or type(usage.get("completion_tokens")) is not int
                or not 1 <= usage["completion_tokens"] <= skill["max_tokens"]):
            raise ValueError("No complete answer")
        return dict(answer=answer.strip(), finish=finished, first_ms=round(first * 1000, 2),
                    total_ms=round((time.monotonic() - started) * 1000, 2),
                    output_tokens=usage.get("completion_tokens"), input_tokens=usage.get("prompt_tokens"))
    finally:
        conn.close()
