"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Socket } from "socket.io-client";
import { getSocket, disconnectSocket } from "@/lib/socketClient";
import { useSignaling, useUserMedia, useWebRTC } from "@/lib/hooks";

export default function RoomPage({ params }: { params: { roomId: string } }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const roomId = params.roomId;
  const userName = searchParams.get("userName") || "User";

  const [socket, setSocket] = useState<Socket | null>(null);
  const [chatMessages, setChatMessages] = useState<
    Array<{
      from: string;
      userName: string;
      message: string;
      timestamp: string;
    }>
  >([]);
  const [chatInput, setChatInput] = useState("");

  const {
    localStream,
    videoRef,
    isMuted,
    isCameraOff,
    toggleMic,
    toggleCamera,
  } = useUserMedia();
  const { peers } = useSignaling(socket, roomId);
  const { remoteStreams, connectionStatus, cleanup, handlePeerDisconnection } =
    useWebRTC(socket, roomId, localStream, peers);

  // Initialize Socket.IO connection
  useEffect(() => {
    const socketInstance = getSocket();
    setSocket(socketInstance);

    socketInstance.on("chat-message", (data) => {
      setChatMessages((prev) => [...prev, data]);
    });

    return () => {
      // Don't disconnect immediately to avoid losing connection
    };
  }, []);

  const handleHangup = () => {
    cleanup();
    if (socket) {
      disconnectSocket();
    }
    if (localStream) {
      localStream.getTracks().forEach((track) => track.stop());
    }
    router.push("/");
  };

  const sendChatMessage = () => {
    if (chatInput.trim() && socket) {
      socket.emit("chat-message", {
        roomId,
        message: chatInput,
        userName,
      });
      setChatInput("");
    }
  };

  const remoteVideoIds = Array.from(peers);

  return (
    <div className="min-h-screen bg-gray-900 flex flex-col">
      {/* Header */}
      <header className="bg-gray-800 border-b border-gray-700 px-6 py-4">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-white">Room: {roomId}</h1>
            <p className="text-gray-400 text-sm">You are {userName}</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="status-badge bg-gray-700">
              {connectionStatus === "waiting" && (
                <span
                  data-test-id="status-waiting"
                  className="flex items-center gap-2"
                >
                  <span className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse"></span>
                  Waiting for others...
                </span>
              )}
              {connectionStatus === "connecting" && (
                <span
                  data-test-id="status-connecting"
                  className="flex items-center gap-2"
                >
                  <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></span>
                  Connecting...
                </span>
              )}
              {connectionStatus === "connected" && (
                <span
                  data-test-id="status-connected"
                  className="flex items-center gap-2"
                >
                  <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                  Connected ({peers.size + 1} participants)
                </span>
              )}
            </div>
            <button
              onClick={handleHangup}
              data-test-id="hangup-button"
              className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg transition duration-200"
            >
              Hang Up
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex gap-4 p-4 overflow-hidden">
        {/* Video Section */}
        <div className="flex-1 flex flex-col">
          {/* Remote Videos Grid */}
          <div
            data-test-id="remote-video-container"
            className={`flex-1 grid gap-4 mb-4 ${
              remoteVideoIds.length === 0
                ? "grid-cols-1"
                : remoteVideoIds.length === 1
                  ? "grid-cols-1"
                  : remoteVideoIds.length === 2
                    ? "grid-cols-2"
                    : "grid-cols-2"
            }`}
          >
            {remoteVideoIds.map((peerId) => (
              <RemoteVideo
                key={peerId}
                peerId={peerId}
                stream={remoteStreams[peerId]}
              />
            ))}
            {remoteVideoIds.length === 0 && (
              <div className="video-container flex items-center justify-center text-gray-400">
                <div className="text-center">
                  <p className="text-lg">Waiting for participants...</p>
                  <p className="text-sm">Share the room ID to invite others</p>
                </div>
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="flex gap-4 justify-center">
            <button
              onClick={toggleMic}
              data-test-id="mute-mic-button"
              className={`flex items-center gap-2 font-bold py-2 px-4 rounded-lg transition duration-200 ${
                isMuted
                  ? "bg-red-600 hover:bg-red-700"
                  : "bg-gray-700 hover:bg-gray-600"
              } text-white`}
            >
              {isMuted ? "🔇" : "🎤"} {isMuted ? "Unmute" : "Mute"}
            </button>
            <button
              onClick={toggleCamera}
              data-test-id="toggle-camera-button"
              className={`flex items-center gap-2 font-bold py-2 px-4 rounded-lg transition duration-200 ${
                isCameraOff
                  ? "bg-red-600 hover:bg-red-700"
                  : "bg-gray-700 hover:bg-gray-600"
              } text-white`}
            >
              {isCameraOff ? "📹" : "📹"}{" "}
              {isCameraOff ? "Camera Off" : "Camera On"}
            </button>
          </div>
        </div>

        {/* Local Video and Chat */}
        <div className="w-80 flex flex-col gap-4">
          {/* Local Video */}
          <div className="video-container aspect-video rounded-lg overflow-hidden flex-shrink-0">
            <video
              ref={videoRef}
              data-test-id="local-video"
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover"
            />
          </div>

          {/* Chat */}
          <div className="flex-1 flex flex-col bg-gray-800 rounded-lg p-4 overflow-hidden">
            <h3 className="text-lg font-bold mb-4 text-white">Chat</h3>
            <div
              data-test-id="chat-log"
              className="flex-1 overflow-y-auto mb-4 space-y-2 text-sm"
            >
              {chatMessages.map((msg, idx) => (
                <div
                  key={idx}
                  data-test-id="chat-message"
                  className="text-gray-300 break-words"
                >
                  <span className="font-semibold text-blue-400">
                    {msg.userName}:
                  </span>{" "}
                  <span>{msg.message}</span>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                data-test-id="chat-input"
                placeholder="Type a message..."
                className="flex-1 px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400 focus:outline-none focus:border-blue-500"
                onKeyPress={(e) => e.key === "Enter" && sendChatMessage()}
              />
              <button
                onClick={sendChatMessage}
                data-test-id="chat-submit"
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded transition duration-200"
              >
                Send
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function RemoteVideo({
  peerId,
  stream,
}: {
  peerId: string;
  stream?: MediaStream;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className="video-container aspect-video rounded-lg overflow-hidden flex items-center justify-center">
      {stream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="text-gray-400 text-center">
          <p>Connecting to peer {peerId.substring(0, 8)}...</p>
        </div>
      )}
    </div>
  );
}
