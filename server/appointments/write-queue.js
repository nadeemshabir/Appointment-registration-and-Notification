// Runs write tasks one at a time.
//
// The generated handlers read the whole JSON file, change it in memory and
// write it back. If two writes run at the same moment, the second can
// overwrite the first one's change, and two patients could get the same
// appointment number. The queue makes each write wait for the one before it.

let tail = Promise.resolve();

export function runExclusive(task) {
    const result = tail.then(task);
    tail = result.catch(() => {}); // a failed task must not block the queue
    return result;
}

export default runExclusive;
