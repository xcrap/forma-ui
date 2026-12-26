import { execFileSync } from 'node:child_process';
import { closeSync, constants, existsSync, openSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Several checkouts can share a machine. Each full check needs its own build
// and all its browser workers. The OS releases this lock even after a crash.
export function queueFullCheck() {
  const mac = process.platform === 'darwin';
  const command = mac ? '/usr/bin/lockf' : '/usr/bin/flock';
  if ((!mac && process.platform !== 'linux') || !existsSync(command)) return;
  const file = join(tmpdir(), 'formafui-check-' + process.getuid() + '.lock');
  const fd = openSync(file, constants.O_CREAT | constants.O_WRONLY | constants.O_NOFOLLOW, 0o600);
  // Descriptor 3 is a copy of our open file. It stays locked in this process
  // after the utility exits. Never unlink it while another checkout could be waiting.
  const lock = (...flags) =>
    execFileSync(command, [...flags, '3'], { stdio: ['ignore', 'inherit', 'inherit', fd] });
  try {
    lock(...(mac ? ['-s', '-t', '0'] : ['-n']));
  } catch (error) {
    if (error.status !== (mac ? 75 : 1)) throw error;
    console.log('Waiting for another Forma full check to finish on this machine.');
    lock();
  }
  return () => closeSync(fd);
}
