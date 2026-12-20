import type { RetrievalMeta } from "@/types";

// A normal reply starts with one metadata frame. A local emergency reply is plain text.
// Neither a partial frame nor its private profile fields belong in a chat message.
export async function readTriageStream(
  stream: ReadableStream<Uint8Array>,
  onMetadata: (meta: RetrievalMeta) => void,
  onReply: (reply: string) => void,
) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let readingHeader = true;
  let reply = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      const text = decoder.decode(value, { stream: !done });
      reply += text;
      if (readingHeader) {
        if (!done && "data:".startsWith(reply)) continue;
        if (reply.startsWith("data:")) {
          const boundary = reply.indexOf("\n\n");
          if (boundary < 0) {
            if (done) throw new Error("Incomplete response header.");
            continue;
          }
          const meta = JSON.parse(reply.slice(5, boundary));
          if (meta?.type !== "meta") throw new Error("Invalid response header.");
          onMetadata(meta);
          reply = reply.slice(boundary + 2);
        }
        readingHeader = false;
      }
      if (text && reply.trim()) onReply(reply);
      if (done) return reply;
    }
  } finally {
    reader.releaseLock();
  }
}
