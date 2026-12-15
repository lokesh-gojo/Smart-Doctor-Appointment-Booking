import { EventEmitter } from "node:events";

const emitter = new EventEmitter();
emitter.setMaxListeners(200);

function channelKey(doctorId, slotDate) {
  return `queue:${String(doctorId)}:${slotDate}`;
}

export function emitQueueUpdate(doctorId, slotDate) {
  emitter.emit(channelKey(doctorId, slotDate), {
    doctorId: String(doctorId),
    slotDate,
    timestamp: new Date().toISOString(),
  });
}

export function subscribeQueueUpdate(doctorId, slotDate, listener) {
  const key = channelKey(doctorId, slotDate);
  emitter.on(key, listener);
  return () => {
    emitter.off(key, listener);
  };
}
