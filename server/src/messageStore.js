import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const filePath = resolve('server/data/messages.json');
let writeQueue = Promise.resolve();

async function readMessages() {
  try {
    const messages = JSON.parse(await readFile(filePath, 'utf8'));
    if (!Array.isArray(messages)) throw new Error('Message store must contain an array.');
    return messages;
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

export async function getConversation(branchId, withBranchId) {
  return writeQueue.then(async () => {
    const messages = await readMessages();
    return messages.filter((message) =>
      (message.senderBranchId === branchId && message.recipientBranchId === withBranchId)
      || (message.senderBranchId === withBranchId && message.recipientBranchId === branchId),
    ).sort((left, right) => left.createdAt.localeCompare(right.createdAt)).slice(-200);
  });
}

export async function saveMessage(message) {
  const operation = writeQueue.then(async () => {
    const messages = await readMessages();
    messages.push(message);
    await mkdir(dirname(filePath), { recursive: true });
    const temporaryPath = `${filePath}.tmp`;
    await writeFile(temporaryPath, `${JSON.stringify(messages, null, 2)}\n`, 'utf8');
    await rename(temporaryPath, filePath);
    return message;
  });
  writeQueue = operation.catch(() => {});
  return operation;
}
