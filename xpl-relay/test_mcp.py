import asyncio,sys
from pathlib import Path
from mcp import ClientSession,StdioServerParameters
from mcp.client.stdio import stdio_client

async def main():
    params=StdioServerParameters(command=sys.executable,args=[str(Path(__file__).with_name("relay_server.py"))])
    async with stdio_client(params) as (r,w):
        async with ClientSession(r,w) as s:
            await s.initialize()
            print([t.name for t in (await s.list_tools()).tools],flush=True)
            async def call(tool="status",**args):
                result=await s.call_tool("relay_"+tool,args)
                print(result.content[0].text,flush=True)
                assert not result.isError
            await call()
            for name,ms in [("hold",2000),("drag",600),("ctrl",100)]:
                await call("test",gesture=name,milliseconds=ms)
                await asyncio.sleep(ms/1000+1.15)
                await call()
            await call("test",gesture="hold",milliseconds=3000)
            await asyncio.sleep(.25)
            await call("stop")
            await call("test",gesture="drag",milliseconds=500)
            await call()
asyncio.run(main())
