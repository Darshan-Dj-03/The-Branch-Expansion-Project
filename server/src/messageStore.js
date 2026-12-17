import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const filePath = resolve('server/data/messages.json');
let writeQueue = Promise.resolve();

async function readMessages() {
  try {
    return JSON.parse(await readFile(filePath, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

export async function getConversation(branchId, withBranchId) {
  const messages = await readMessages();
  return messages.filter((message) =>
    (message.senderBranchId === branchId && message.recipientBranchId === withBranchId)
    || (message.senderBranchId === withBranchId && message.recipientBranchId === branchId),
  ).slice(-200);
}

export async function saveMessage(message) {
  const operation = writeQueue.then(async () => {
    const messages = await readMessages();
    messages.push(message);
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, `${JSON.stringify(messages, null, 2)}\n`, 'utf8');
    return message;
  });
  writeQueue = operation.catch(() => {});
  return operation;
}
