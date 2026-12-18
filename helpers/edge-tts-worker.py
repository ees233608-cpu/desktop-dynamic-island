import sys
import json
import asyncio
import base64
import io

try:
    import edge_tts
except Exception as e:
    sys.stdout.write(json.dumps({"ready": False, "error": str(e)}) + "\n")
    sys.stdout.flush()
    sys.exit(1)


async def synth(text, voice, rate, pitch):
    comm = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch=pitch)
    buf = io.BytesIO()
    async for chunk in comm.stream():
        if chunk.get("type") == "audio":
            buf.write(chunk["data"])
    return base64.b64encode(buf.getvalue()).decode("ascii")


def main():
    try:
        sys.stdin.reconfigure(encoding="utf-8", errors="replace")
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    sys.stdout.write(json.dumps({"ready": True}) + "\n")
    sys.stdout.flush()
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        req_id = ""
        try:
            req = json.loads(line)
            req_id = req.get("id", "")
            text = str(req.get("text", "")).strip()
            voice = str(req.get("voice", "zh-CN-XiaoxiaoNeural"))
            rate = str(req.get("rate", "+0%"))
            pitch = str(req.get("pitch", "+0Hz"))
            if not text:
                out = {"id": req_id, "ok": False, "error": "empty"}
            else:
                b64 = loop.run_until_complete(synth(text, voice, rate, pitch))
                out = {"id": req_id, "ok": bool(b64), "b64": b64}
        except Exception as e:
            out = {"id": req_id, "ok": False, "error": str(e)}
        sys.stdout.write(json.dumps(out) + "\n")
        sys.stdout.flush()


if __name__ == "__main__":
    main()
