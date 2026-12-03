import { UploadQueue } from '../src/submissions/upload-queue';

describe('one upload at a time (D-044)', () => {
  const tick = () => new Promise((resolve) => setImmediate(resolve));

  it('gives the slot in order of arrival and passes it on when released', async () => {
    const queue = new UploadQueue();
    const started: string[] = [];
    await queue.acquire('a');
    const b = queue.acquire('b').then(() => started.push('b'));
    const c = queue.acquire('c').then(() => started.push('c'));
    await tick();
    expect(started).toEqual([]);

    queue.release('a');
    await b;
    await tick();
    expect(started).toEqual(['b']);
    queue.release('b');
    await c;
    expect(started).toEqual(['b', 'c']);
    queue.release('c');
    await queue.acquire('a');
  });

  it('refuses a second upload from an account whose upload runs or waits, with 429', async () => {
    const queue = new UploadQueue();
    await queue.acquire('a');
    await expect(queue.acquire('a')).rejects.toMatchObject({ status: 429 });

    const waiting = queue.acquire('b');
    await expect(queue.acquire('b')).rejects.toMatchObject({ status: 429 });
    queue.release('a');
    await waiting;
  });

  it('refuses with 503 when 10 uploads already wait', async () => {
    const queue = new UploadQueue();
    await queue.acquire('running');
    const waiting = Array.from({ length: 10 }, (_, i) => queue.acquire(`w${i}`));
    await expect(queue.acquire('late')).rejects.toMatchObject({ status: 503 });

    queue.release('running');
    for (let i = 0; i < 10; i += 1) {
      await waiting[i];
      queue.release(`w${i}`);
    }
  });
});
