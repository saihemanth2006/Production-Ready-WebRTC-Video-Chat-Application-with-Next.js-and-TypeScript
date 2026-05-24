import { createServer } from "http";
import { parse } from "url";
import next from "next";
import { Server as SocketIOServer } from "socket.io";

const dev = process.env.NODE_ENV !== "production";
const app = next({ dev });
const handle = app.getRequestHandler();
const port = parseInt(process.env.PORT || "3000", 10);

// Type definitions for room and user management
interface User {
  socketId: string;
  roomId: string;
}

interface Room {
  users: Map<string, User>;
}

const rooms = new Map<string, Room>();

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    const parsedUrl = parse(req.url!, true);
    handle(req, res, parsedUrl);
  });

  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
  });

  // Socket.IO event handlers
  io.on("connection", (socket) => {
    console.log("A user connected:", socket.id);

    socket.on("join-room", (roomId: string) => {
      console.log(`User ${socket.id} joining room ${roomId}`);

      // Get or create room
      if (!rooms.has(roomId)) {
        rooms.set(roomId, { users: new Map() });
      }

      const room = rooms.get(roomId)!;

      // Add user to room
      room.users.set(socket.id, { socketId: socket.id, roomId });

      // Join the socket to a room namespace
      socket.join(roomId);

      // Get list of existing users in the room
      const existingUsers = Array.from(room.users.values()).filter(
        (u) => u.socketId !== socket.id,
      );

      // Notify the new user about existing users
      socket.emit(
        "existing-users",
        existingUsers.map((u) => u.socketId),
      );

      // Notify all users in the room about the new user
      socket.to(roomId).emit("user-joined", socket.id);

      console.log(`Room ${roomId} now has ${room.users.size} users`);
    });

    socket.on("offer", (data: { to: string; offer: any; roomId: string }) => {
      console.log(
        `Offer from ${socket.id} to ${data.to} in room ${data.roomId}`,
      );
      io.to(data.to).emit("offer", {
        from: socket.id,
        offer: data.offer,
      });
    });

    socket.on("answer", (data: { to: string; answer: any; roomId: string }) => {
      console.log(
        `Answer from ${socket.id} to ${data.to} in room ${data.roomId}`,
      );
      io.to(data.to).emit("answer", {
        from: socket.id,
        answer: data.answer,
      });
    });

    socket.on(
      "ice-candidate",
      (data: { to: string; candidate: any; roomId: string }) => {
        io.to(data.to).emit("ice-candidate", {
          from: socket.id,
          candidate: data.candidate,
        });
      },
    );

    socket.on(
      "chat-message",
      (data: { roomId: string; message: string; userName: string }) => {
        console.log(
          `Chat from ${socket.id} in room ${data.roomId}: ${data.message}`,
        );
        io.to(data.roomId).emit("chat-message", {
          from: socket.id,
          userName: data.userName,
          message: data.message,
          timestamp: new Date().toISOString(),
        });
      },
    );

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.id);

      // Find and remove user from all rooms
      for (const [roomId, room] of rooms.entries()) {
        if (room.users.has(socket.id)) {
          room.users.delete(socket.id);
          // Notify other users in the room
          socket.to(roomId).emit("user-left", socket.id);

          // Clean up empty rooms
          if (room.users.size === 0) {
            rooms.delete(roomId);
          }
        }
      }
    });
  });

  httpServer.listen(port, () => {
    console.log(`> Ready on http://localhost:${port}`);
  });
});
