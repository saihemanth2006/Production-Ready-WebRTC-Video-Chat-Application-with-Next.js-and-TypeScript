import { useEffect, useRef, useState, useCallback } from "react";
import { Socket } from "socket.io-client";

export interface PeerConnection {
  peerConnection: RTCPeerConnection;
  stream: MediaStream | null;
}

interface PeerConnectionState {
  [peerId: string]: PeerConnection;
}

const ICE_SERVERS = {
  iceServers: [
    {
      urls: [
        process.env.NEXT_PUBLIC_STUN_SERVER || "stun:stun.l.google.com:19302",
      ],
    },
  ],
};

export const useWebRTC = (
  socket: Socket | null,
  roomId: string | null,
  localStream: MediaStream | null,
  peers: Set<string>,
) => {
  const [remoteStreams, setRemoteStreams] = useState<{
    [peerId: string]: MediaStream;
  }>({});
  const [connectionStatus, setConnectionStatus] = useState<
    "waiting" | "connecting" | "connected"
  >("waiting");
  const peerConnectionsRef = useRef<PeerConnectionState>({});

  const createPeerConnection = useCallback(
    (peerId: string): RTCPeerConnection => {
      console.log("Creating peer connection for:", peerId);
      const peerConnection = new RTCPeerConnection(ICE_SERVERS);

      // Add local stream tracks to peer connection
      if (localStream) {
        localStream.getTracks().forEach((track) => {
          peerConnection.addTrack(track, localStream);
        });
      }

      // Handle ICE candidates
      peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
          socket?.emit("ice-candidate", {
            to: peerId,
            candidate: event.candidate,
            roomId,
          });
        }
      };

      // Handle remote stream
      peerConnection.ontrack = (event) => {
        console.log("Received remote track:", event.track.kind);
        if (event.streams && event.streams.length > 0) {
          const remoteStream = event.streams[0];
          setRemoteStreams((prev) => ({
            ...prev,
            [peerId]: remoteStream,
          }));
        }
      };

      // Handle connection state changes
      peerConnection.onconnectionstatechange = () => {
        console.log(
          `Connection state with ${peerId}:`,
          peerConnection.connectionState,
        );
        if (
          peerConnection.connectionState === "failed" ||
          peerConnection.connectionState === "disconnected"
        ) {
          handlePeerDisconnection(peerId);
        }
      };

      peerConnection.oniceconnectionstatechange = () => {
        console.log(
          `ICE connection state with ${peerId}:`,
          peerConnection.iceConnectionState,
        );
      };

      peerConnectionsRef.current[peerId] = {
        peerConnection,
        stream: null,
      };

      return peerConnection;
    },
    [localStream, socket, roomId],
  );

  const createOffer = useCallback(
    async (peerId: string) => {
      try {
        const peerConnection =
          peerConnectionsRef.current[peerId]?.peerConnection ||
          createPeerConnection(peerId);

        const offer = await peerConnection.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });
        await peerConnection.setLocalDescription(offer);

        socket?.emit("offer", {
          to: peerId,
          offer,
          roomId,
        });
      } catch (error) {
        console.error("Error creating offer:", error);
      }
    },
    [createPeerConnection, socket, roomId],
  );

  const handleOffer = useCallback(
    async (data: { from: string; offer: RTCSessionDescriptionInit }) => {
      try {
        const { from: peerId, offer } = data;
        const peerConnection =
          peerConnectionsRef.current[peerId]?.peerConnection ||
          createPeerConnection(peerId);

        await peerConnection.setRemoteDescription(
          new RTCSessionDescription(offer),
        );

        const answer = await peerConnection.createAnswer();
        await peerConnection.setLocalDescription(answer);

        socket?.emit("answer", {
          to: peerId,
          answer,
          roomId,
        });
      } catch (error) {
        console.error("Error handling offer:", error);
      }
    },
    [createPeerConnection, socket, roomId],
  );

  const handleAnswer = useCallback(
    async (data: { from: string; answer: RTCSessionDescriptionInit }) => {
      try {
        const { from: peerId, answer } = data;
        const peerConnection =
          peerConnectionsRef.current[peerId]?.peerConnection;

        if (peerConnection) {
          await peerConnection.setRemoteDescription(
            new RTCSessionDescription(answer),
          );
        }
      } catch (error) {
        console.error("Error handling answer:", error);
      }
    },
    [],
  );

  const handleIceCandidate = useCallback(
    async (data: { from: string; candidate: RTCIceCandidate }) => {
      try {
        const { from: peerId, candidate } = data;
        const peerConnection =
          peerConnectionsRef.current[peerId]?.peerConnection;

        if (peerConnection) {
          await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
        }
      } catch (error) {
        console.error("Error adding ICE candidate:", error);
      }
    },
    [],
  );

  const handlePeerDisconnection = useCallback((peerId: string) => {
    console.log("Handling peer disconnection:", peerId);
    const peerConnection = peerConnectionsRef.current[peerId];
    if (peerConnection) {
      peerConnection.peerConnection.close();
      delete peerConnectionsRef.current[peerId];
    }

    setRemoteStreams((prev) => {
      const next = { ...prev };
      delete next[peerId];
      return next;
    });
  }, []);

  // Set up socket listeners and establish connections
  useEffect(() => {
    if (!socket || !roomId || !localStream) return;

    socket.on("offer", handleOffer);
    socket.on("answer", handleAnswer);
    socket.on("ice-candidate", handleIceCandidate);

    // When peers are updated, create connections
    peers.forEach((peerId) => {
      if (!peerConnectionsRef.current[peerId]) {
        createOffer(peerId);
      }
    });

    // Update connection status
    const activeConnections = Object.keys(peerConnectionsRef.current).length;
    if (activeConnections === 0) {
      setConnectionStatus("waiting");
    } else {
      setConnectionStatus("connected");
    }

    return () => {
      socket.off("offer", handleOffer);
      socket.off("answer", handleAnswer);
      socket.off("ice-candidate", handleIceCandidate);
    };
  }, [
    socket,
    roomId,
    localStream,
    peers,
    createOffer,
    handleOffer,
    handleAnswer,
    handleIceCandidate,
  ]);

  const cleanup = useCallback(() => {
    Object.entries(peerConnectionsRef.current).forEach(([_, peerConn]) => {
      peerConn.peerConnection.close();
    });
    peerConnectionsRef.current = {};
    setRemoteStreams({});
  }, []);

  return {
    remoteStreams,
    connectionStatus,
    cleanup,
    handlePeerDisconnection,
  };
};
