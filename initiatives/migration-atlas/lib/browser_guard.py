"""Keep Mac Codex sessions from launching the Atlas Playwright browsers."""
import os
import sys


def check_browser_launch(platform=sys.platform, env=os.environ):
    if platform == 'darwin' and (
        env.get('CODEX_SHELL') == '1' or env.get('CODEX_SANDBOX') == 'seatbelt'
        or any(env.get(name) for name in (
            'CODEX_THREAD_ID', 'CODEX_SESSION_ID', 'CODEX_APP_TOOLS_PIPE_PATH', 'CODEX_TOOL_CALL_ID'
        ))
    ):
        raise SystemExit('Browser launch stopped before startup in Codex on macOS. '
                         'Use a managed browser or run the browser tests on a separate runner.')
