import type { Server as SocketIOServer } from 'socket.io';

let io: SocketIOServer | null = null;

export function setIo(server: SocketIOServer): void {
  io = server;
}

// Notify a restaurant's connected clients that its orders changed.
export function emitOrderUpdate(restaurantId: string): void {
  if (io) io.to(`restaurant:${restaurantId}`).emit('order:updated', { restaurantId });
}