"""XPL Relay / Lokaler MCP-Zugang zum Gestenlabor."""
from typing import Literal
import time
from mcp.server.fastmcp import FastMCP

server = FastMCP("XPL Relay")

def send(message: str) -> str:
    for attempt in range(12):
        try:
            with open(r"\\.\pipe\XPLRelayLab1", "r+b", buffering=0) as pipe:
                pipe.write(message.encode("ascii"))
                return pipe.read(512).decode("utf-8")
        except OSError:
            time.sleep(.04)
    raise RuntimeError("XPL Relay über den Desktop öffnen und das Gestenlabor aktivieren.")

@server.tool()
def relay_status() -> str:
    """Letzte Messung des lokalen Testfelds abrufen."""
    return send("status")

@server.tool()
def relay_stop() -> str:
    """Test sofort abbrechen und bis zum manuellen Reset sperren."""
    return send("stop")

@server.tool()
def relay_test(gesture: Literal["hold","drag","ctrl"], milliseconds: int=2000) -> str:
    """Eine Geste nur im aktiven XPL-Testfeld starten. Dauer 50 bis 4000 ms."""
    if not 50 <= milliseconds <= 4000:
        raise ValueError("50 bis 4000 ms erlaubt")
    return send(f"{gesture} {milliseconds}")

if __name__ == "__main__":
    server.run(transport="stdio")
