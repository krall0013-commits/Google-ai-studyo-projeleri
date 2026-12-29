const PLAYER_STORAGE_KEY = 'mahalle_son_isik_player_id';

function getOrCreatePlayerId(): string {
  try {
    const existing = window.localStorage.getItem(PLAYER_STORAGE_KEY);
    if (existing && existing.trim().length > 0) return existing;
    const generated = `oyuncu_${crypto.randomUUID().slice(0, 8)}`;
    window.localStorage.setItem(PLAYER_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `oyuncu_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export async function startBackendRun(): Promise<string | null> {
  try {
    const res = await fetch('/api/runs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        player_id: getOrCreatePlayerId(),
        district_id: 'sahil_sokak_01',
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { run?: { run_id?: string } };
    return data.run?.run_id ?? null;
  } catch {
    return null;
  }
}

export async function recordBackendCheckpoint(
  runId: string | null,
  seq: number,
  nodeId: string,
  label: string,
): Promise<void> {
  if (!runId) return;
  try {
    await fetch(`/api/runs/${encodeURIComponent(runId)}/checkpoints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        seq,
        payload: { node_id: nodeId, label },
      }),
    });
  } catch {
    // Keep gameplay uninterrupted if backend is temporarily unreachable
  }
}

export async function finishBackendRun(runId: string | null): Promise<void> {
  if (!runId) return;
  try {
    await fetch(`/api/runs/${encodeURIComponent(runId)}/finish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        finish_request_id: `finish_${runId}`,
        outcome: 'EXTRACTED',
      }),
    });
  } catch {
    // Keep gameplay uninterrupted if backend is temporarily unreachable
  }
}
