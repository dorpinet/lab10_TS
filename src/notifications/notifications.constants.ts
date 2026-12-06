export const ROOM_PREFIX = 'preorder_';
export const STOCK_EVENT = 'bookStockArrived';
export const ROOM_RE = new RegExp(`^${ROOM_PREFIX}[A-Za-z0-9-]{1,64}$`);
export const roomOf = (bookId: string): string => `${ROOM_PREFIX}${bookId}`;