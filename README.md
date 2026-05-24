# WebRTC Video Chat Application

A video chat application built with Next.js, TypeScript, and WebRTC that lets up to 4 people talk to each other in real time with direct peer-to-peer connections.

## What It Does

- Real-time video chat with peer-to-peer connections
- Support for up to 4 people in the same chat room
- Mute and camera controls
- Text chat alongside video
- Connection status indicators
- Works with Docker for easy deployment
- Type-safe with TypeScript

## Getting Started

### Requirements

- Node.js 18 or newer
- npm or yarn
- A modern browser (Chrome, Firefox, Safari, Edge)
- Camera and microphone access

### Local Setup

1. Clone the repository:

```bash
git clone <repository-url>
cd Production-Ready-WebRTC-Video-Chat-Application-with-Next.js-and-TypeScript
```

2. Install dependencies:

```bash
npm install
```

3. Set up environment variables:

```bash
cp .env.example .env.local
```

4. Start the development server:

```bash
npm run dev
```

5. Open your browser to http://localhost:3000

### How to Use

1. Go to the home page
2. Click "Create New Room" or enter a room ID to join
3. Allow camera and microphone access when prompted
4. Share the room ID with others to invite them
5. Use the buttons to mute, toggle camera, or send messages

## Docker Deployment

To run the application in Docker:

```bash
docker-compose up --build
```

The application will be available at http://localhost:3000

The health check will verify the container is running properly.

## Project Structure

```
app/                      - Application pages and routes
  page.tsx               - Home page
  layout.tsx             - Root layout
  api/health/            - Health check endpoint
  room/[roomId]/         - Video chat room page

lib/
  hooks/                 - React hooks for WebRTC logic
    useSignaling.ts      - WebSocket event handling
    useUserMedia.ts      - Camera and microphone management
    useWebRTC.ts         - Peer connection management
  socketClient.ts        - Socket.IO client setup

server.ts                - Custom Node server with Socket.IO
package.json             - Project dependencies
Dockerfile               - Container definition
docker-compose.yml       - Docker setup
.env.example             - Environment variables template
```

## Environment Variables

You need these environment variables to run the application:

- `PORT` - Server port (default: 3000)
- `NEXT_PUBLIC_STUN_SERVER` - STUN server for network traversal (default: stun:stun.l.google.com:19302)
- `NODE_ENV` - Environment (development or production)

## How Video Chat Works

When two people join the same room:

1. Each person's browser connects to the server
2. The server tells them about each other
3. Each browser creates a direct connection to the other
4. Video and audio flow directly between the browsers (not through the server)
5. The server only handles initial connection setup and chat messages

This direct connection is what makes it fast and uses less server resources.

## Controls

In the video chat room, you can:

- Mute your microphone
- Turn your camera on or off
- Send text messages
- See who's connected
- Hang up to leave the call

## Building for Production

To build the application:

```bash
npm run build
npm start
```

The application will start on port 3000.

## Support

If you run into issues:

1. Make sure you granted camera and microphone permissions
2. Check that your browser supports WebRTC
3. Verify your internet connection is stable
4. Try refreshing the page
5. Check the browser console (F12) for error messages

## API Endpoints

- `GET /api/health` - Health check endpoint for Docker
  Returns: `{ "status": "ok", "message": "Application is running" }`

## Technologies Used

- Next.js 14 - React framework
- TypeScript - Type-safe JavaScript
- WebRTC - Peer-to-peer video and audio
- Socket.IO - Real-time communication for signaling
- Tailwind CSS - Styling
- Docker - Containerization

## License

MIT License

### No Video from Remote Peer

1. **Check Connection Status**: Verify status shows "Connected"
2. **Check WebSocket**: Open browser DevTools → Network → WS tab, verify WebSocket is open
3. **Check WebRTC**: Open `chrome://webrtc-internals` (Chrome) to debug peer connections
4. **Check ICE**: Verify ICE candidates are being exchanged

### High Latency or Video Lag

1. **Check Network**: Ensure sufficient bandwidth (2.5+ Mbps recommended)
2. **Check CPU**: High CPU usage can cause encoding delays
3. **Reduce Resolution**: Consider reducing video resolution in `useUserMedia.ts`
4. **Close Other Applications**: Free up system resources

### Connection Fails to Establish

1. **Check STUN Server**: Verify STUN server is accessible

   ```bash
   # Test STUN server connectivity (Linux/Mac)
   telnet stun.l.google.com 19302
   ```

2. **Check Firewall**: Ensure firewall allows WebRTC ports (typically 49152-65535 UDP)

3. **Check NAT Type**: Some restrictive NAT types may require TURN servers (out of scope for this project)

### Docker Build Fails

1. **Check Docker**: Ensure Docker daemon is running
2. **Check Space**: Verify sufficient disk space
3. **Check Node Version**: Verify compatible Node.js version in Dockerfile

## Performance Considerations

### Optimization Tips

1. **Video Resolution**: Adjust resolution based on network conditions

   ```typescript
   // In useUserMedia.ts
   video: {
     width: { ideal: 1280 },  // Adjust based on needs
     height: { ideal: 720 }
   }
   ```

2. **Frame Rate**: Consider reducing frame rate for lower bandwidth

   ```typescript
   video: {
     frameRate: {
       ideal: 24;
     } // Default is 30
   }
   ```

3. **ICE Candidate Filtering**: Reduce number of ICE candidates sent

   ```typescript
   // In RTCPeerConnection creation
   iceTransportPolicy: "relay"; // Only use TURN servers
   ```

4. **Bundle Policy**: Group media streams efficiently
   ```typescript
   bundlePolicy: "max-bundle";
   ```

### Memory Management

- **Stream Cleanup**: Always call `track.stop()` when disconnecting
- **Peer Connection Cleanup**: Call `peerConnection.close()` when done
- **Event Listener Cleanup**: Unsubscribe from WebSocket events on unmount

## Security Considerations

### Current Implementation

- **WebSocket CORS**: Set to "\*" for development (should be restricted in production)
- **No Authentication**: Signaling server accepts any connection (implement auth in production)
- **No Encryption**: Relies on browser's default TLS for WebSocket

### Production Recommendations

1. **Implement Authentication**:

   ```typescript
   // In server.ts
   io.use((socket, next) => {
     const token = socket.handshake.auth.token;
     if (!token || !validateToken(token)) {
       return next(new Error("Authentication failed"));
     }
     next();
   });
   ```

2. **Restrict CORS**:

   ```typescript
   const io = new Server(httpServer, {
     cors: {
       origin: ["https://yourdomain.com"],
       credentials: true,
     },
   });
   ```

3. **Rate Limiting**: Implement rate limiting on signaling messages

4. **Secure WebSocket (WSS)**: Use WSS instead of WS with proper SSL/TLS certificates

5. **Input Validation**: Validate all incoming messages

6. **Room Access Control**: Implement authorization checks for room access

## Contributing

We welcome contributions! Please follow these guidelines:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For issues, questions, or suggestions, please open an issue on GitHub or contact the development team.

## Changelog

### Version 1.0.0 (Initial Release)

- ✅ Core WebRTC implementation with mesh topology
- ✅ Multi-peer video chat (up to 4 participants)
- ✅ Real-time text chat
- ✅ Media controls (mute, camera toggle)
- ✅ Responsive UI with Tailwind CSS
- ✅ Docker containerization
- ✅ Health checks and monitoring
- ✅ Comprehensive documentation

## Acknowledgments

- [WebRTC Documentation](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API)
- [Next.js Documentation](https://nextjs.org/docs)
- [Socket.IO Documentation](https://socket.io/docs/)
- [Tailwind CSS](https://tailwindcss.com/)
