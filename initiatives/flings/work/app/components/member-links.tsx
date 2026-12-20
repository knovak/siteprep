'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

type LinkInfo = {
  id: string;
  issued: number;
  first_used: number | null;
  send_until: number;
  expires: number;
  active_sessions: number;
};
type Props = {
  fling: string;
  member: string;
  name: string;
  closed: boolean;
  request: (path: string, method?: string, body?: unknown) => Promise<unknown>;
  resetReview: () => void;
};
const when = (ms: number) => new Date(ms).toLocaleString();

export default function MemberLinks(props: Props) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  return (
    <>
      <Button
        variant="outline"
        aria-expanded={expanded}
        aria-controls={expanded ? id : undefined}
        aria-label={'Member links for ' + props.name}
        onClick={() => setExpanded(!expanded)}
      >
        Member links
      </Button>
      {expanded && <LinkPanel {...props} id={id} />}
    </>
  );
}

function LinkPanel({
  fling,
  member,
  name,
  closed,
  request,
  resetReview,
  id,
}: Props & { id: string }) {
  const endpoint = fling + '/organizer/' + member + '/';
  const [links, setLinks] = useState<LinkInfo[] | null>(null);
  const [confirm, setConfirm] = useState<LinkInfo | 'replace' | null>(null);
  const [ready, setReady] = useState<{ url: string; until: number } | null>(
    null,
  );
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const run = useRef(0);
  const refresh = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);

  const update = useCallback(
    async (
      action: 'links' | 'issue' | 'replace' | 'revoke',
      codeId?: string,
    ) => {
      const sequence = ++run.current;
      const current = () => run.current === sequence;
      setBusy(true);
      setError('');
      setNotice('');
      setReady(null);
      setConfirm(null);
      try {
        if (action === 'revoke') {
          await request(endpoint + action, 'POST', { codeId });
          if (!current()) return;
          setNotice('Link revoked. Sessions opened with it have ended.');
        } else if (action !== 'links') {
          const issued = (await request(
            endpoint + action,
            'POST',
            action === 'replace' ? { confirm: true } : {},
          )) as { code: string; sendUntil: number };
          if (!current()) return;
          setReady({
            url:
              window.location.origin +
              '/f/' +
              fling +
              '/member#code=' +
              issued.code,
            until: issued.sendUntil,
          });
          setNotice(
            action === 'replace'
              ? 'Old links and sessions ended. A new link is ready.'
              : 'Link ready. Nothing was sent.',
          );
        }
        const result = (await request(endpoint + 'links')) as {
          links: LinkInfo[];
        };
        if (current()) setLinks(result.links);
      } catch {
        if (current()) {
          setLinks(null);
          setReady(null);
          setError(
            'Could not verify current access. Refresh the list before trying again.',
          );
        }
      } finally {
        if (current()) setBusy(false);
      }
    },
    [endpoint, fling, request],
  );

  useEffect(() => {
    let mounted = true;
    void Promise.resolve().then(() => {
      if (mounted) void update('links');
    });
    const invalidate = () => {
      run.current++;
    };
    // Forget any displayed link while away. Ignore late responses on return.
    const hide = () => {
      invalidate();
      setConfirm(null);
      setReady(null);
      setLinks(null);
      setNotice('');
      setBusy(false);
    };
    const reload = () => void update('links');
    window.addEventListener('blur', hide);
    window.addEventListener('focus', reload);
    return () => {
      mounted = false;
      invalidate();
      window.removeEventListener('blur', hide);
      window.removeEventListener('focus', reload);
    };
  }, [update]);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(
      () => {
        setReady(null);
        setNotice('The sending window ended. Prepare a current link.');
      },
      Math.max(0, ready.until - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [ready]);

  async function copy() {
    if (!ready || ready.until <= Date.now()) return;
    const sequence = run.current;
    try {
      await navigator.clipboard.writeText(ready.url);
      if (sequence === run.current)
        setNotice('Private link copied. Share it only with ' + name + '.');
    } catch {
      if (sequence !== run.current) return;
      field.current?.select();
      setNotice('Copy the selected link manually.');
    }
  }

  return (
    <section
      id={id}
      className="member-links"
      aria-label={'Personal access for ' + name}
    >
      <h4>Personal access for {name}</h4>
      <p>
        Anyone with a link can act as {name} in this gathering. Keep it private.
      </p>
      <div className="actions">
        <Button
          ref={refresh}
          variant="outline"
          aria-disabled={busy}
          onClick={() => !busy && void update('links')}
        >
          Refresh links
        </Button>
        {!closed && links && (
          <>
            <Button
              aria-disabled={busy}
              onClick={() => !busy && void update('issue')}
            >
              Prepare link
            </Button>
            {links.length > 0 && (
              <Button
                variant="destructive"
                disabled={busy}
                onClick={() => setConfirm('replace')}
              >
                Replace all links
              </Button>
            )}
          </>
        )}
      </div>
      <p className="muted">
        {closed
          ? 'Reopen the gathering to prepare or replace links.'
          : 'Prepare reuses the current link for 14 days. Older links can still work until they expire.'}
      </p>
      <output>{busy ? 'Checking links…' : notice}</output>
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      {ready && !closed && (
        <div className="actions">
          <Input
            aria-label={'Private link for ' + name}
            ref={field}
            readOnly
            autoComplete="off"
            value={ready.url}
            onFocus={(event) => event.target.select()}
          />
          <Button onClick={() => void copy()}>Copy link</Button>
          <Button
            variant="outline"
            onClick={() => {
              setReady(null);
              setNotice('');
              refresh.current?.focus();
            }}
          >
            Hide link
          </Button>
        </div>
      )}
      {links?.length === 0 && <p>No active links or sessions.</p>}
      {links?.map((link) => (
        <div className="link-record" key={link.id}>
          <div>
            <strong>Issued {when(link.issued)}</strong>
            <p>Send by {when(link.send_until)}</p>
            <p>Link expiry {when(link.expires)}</p>
            <p>
              {link.first_used
                ? 'First used ' + when(link.first_used)
                : 'Never used'}{' '}
              · {link.active_sessions} active{' '}
              {link.active_sessions === 1 ? 'session' : 'sessions'}
            </p>
          </div>
          <Button
            variant="destructive"
            disabled={busy}
            aria-label={'Revoke link issued ' + when(link.issued)}
            onClick={() => setConfirm(link)}
          >
            Revoke link
          </Button>
        </div>
      ))}
      <AlertDialog
        open={!!confirm}
        onOpenChange={(open) => !open && setConfirm(null)}
      >
        <AlertDialogContent finalFocus={refresh}>
          <AlertDialogTitle>
            {confirm === 'replace'
              ? 'Replace all links for '
              : 'Revoke this link for '}
            {name}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            {confirm === 'replace'
              ? 'All previous links and sessions for this member will stop working. A new link will be ready to copy.'
              : confirm &&
                'The link issued ' +
                  when(confirm.issued) +
                  ' and every session opened with it will stop working. Other links stay valid.'}{' '}
            This clears the current message draft or review. Nothing will be
            sent.
          </AlertDialogDescription>
          <AlertDialogCancel>Keep access</AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={() => {
              if (!confirm) return;
              resetReview();
              if (confirm === 'replace') void update('replace');
              else void update('revoke', confirm.id);
            }}
          >
            {confirm === 'replace'
              ? 'Confirm replacement'
              : 'Confirm revocation'}
          </Button>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
