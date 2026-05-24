import { useEffect, useRef, useState, useCallback } from "react";
import { Socket } from "socket.io-client";

export interface SignalingMessage {
  type: "offer" | "answer" | "ice-candidate" | "user-joined" | "user-left";
  from?: string;
  data?: any;
}

export const useSignaling = (socket: Socket | null, roomId: string | null) => {
  const [peers, setPeers] = useState<Set<string>>(new Set());
  const [signalingError, setSignalingError] = useState<string | null>(null);

  useEffect(() => {
    if (!socket || !roomId) return;

    const handleUserJoined = (userId: string) => {
      console.log("User joined:", userId);
      setPeers((prev) => new Set([...prev, userId]));
    };

    const handleUserLeft = (userId: string) => {
      console.log("User left:", userId);
      setPeers((prev) => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
    };

    const handleExistingUsers = (userIds: string[]) => {
      console.log("Existing users:", userIds);
      setPeers(new Set(userIds));
    };

    socket.on("user-joined", handleUserJoined);
    socket.on("user-left", handleUserLeft);
    socket.on("existing-users", handleExistingUsers);

    // Emit join-room event
    socket.emit("join-room", roomId);

    return () => {
      socket.off("user-joined", handleUserJoined);
      socket.off("user-left", handleUserLeft);
      socket.off("existing-users", handleExistingUsers);
    };
  }, [socket, roomId]);

  return { peers, signalingError };
};
