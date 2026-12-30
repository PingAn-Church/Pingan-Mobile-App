export const readablePhoto = m => m?.type === "image" && !!m.content &&
  !m.reported && !m.recalled && !m.deleted && !m.failed && !m.pending;

export function containsMessage(row, id) {
  return String(row.messageId) === String(id) || !!row.photos?.some(m => String(m.messageId) === String(id));
}

// Combine consecutive photos only. Date and unread dividers, resends and
// individually reacted-to images retain their own positions in the timeline.
export function albumRows(rows) {
  const output = [];
  for (const row of rows) {
    const last = output[output.length - 1];
    if (row.albumId && row.albumId === last?.albumId && row.senderId === last.senderId &&
        readablePhoto(row) && readablePhoto(last) && !row.replyTo && !row.reactions?.length &&
        !last.reactions?.length && (last.photos?.length || 1) < 9) {
      output[output.length - 1] = {
        ...row, replyTo: last.replyTo, photos: [...(last.photos || [last]), row],
      };
    } else {
      output.push(row);
    }
  }
  return output;
}
