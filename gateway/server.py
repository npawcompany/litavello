"""Private HTTP entrypoint. h11 accepts custom request methods."""
import os
import httpx

origin=os.environ.get('LITA_UPSTREAM','http://127.0.0.1:3000').rstrip('/')
hop={b'connection',b'transfer-encoding',b'keep-alive',b'upgrade',b'te',b'trailer',b'proxy-authorization',b'proxy-authenticate'}
override=b'x-http-method-override'
# Only the connection pool is shared. Cookies stay on each individual request.
transport=httpx.AsyncHTTPTransport(trust_env=False)

async def app(scope, receive, send):
    if scope['type']!='http':
        return
    async def reject(code):
        await send({'type':'http.response.start','status':code,'headers':[]})
        await send({'type':'http.response.body','body':b''})
    method=scope['method']
    path=scope['raw_path']
    api=path.startswith((b'/api/v1/',b'/api/v2/'))
    if method=='UPDATE' and not api:
        return await reject(405)
    skip=hop|{b'content-length',b'forwarded',b'x-real-ip',b'x-litavello-peer',b'x-litavello-gateway'}
    headers=[(k,v) for k,v in scope['headers'] if k not in skip and not k.startswith(b'x-forwarded-')]
    if os.environ.get('LITA_GATEWAY_SECRET') and scope.get('client'):
        headers.extend([(b'x-litavello-peer',scope['client'][0].encode()),
                        (b'x-litavello-gateway',os.environ['LITA_GATEWAY_SECRET'].encode())])
    if method=='UPDATE':
        headers=[(k,v) for k,v in headers if k!=override]+[(override,b'UPDATE')]
        method='POST'
    # Bound article writes before sending them to the JSON parser. Uploads have their own budget.
    limit=1048576 if api and 'posts' in scope['path'].split('/')[4:6] else 24000000
    data=bytearray()
    while True:
        part=await receive()
        if part['type']=='http.disconnect':
            return
        data.extend(part.get('body',b''))
        if len(data)>limit:
            return await reject(413)
        if not part.get('more_body'):
            break
    url=httpx.URL(origin).copy_with(raw_path=path+(b'?'+scope['query_string'] if scope['query_string'] else b''))
    if not any(k==b'accept-encoding' for k,_ in headers):
        headers.append((b'accept-encoding',b'identity'))
    started=False
    try:
        request=httpx.Request(method,url,headers=headers,content=bytes(data),
                              extensions={'timeout':httpx.Timeout(60).as_dict()})
        response=await transport.handle_async_request(request)
        try:
            out=[(k.lower(),v) for k,v in response.headers.raw if k.lower() not in hop]
            await send({'type':'http.response.start','status':response.status_code,'headers':out})
            started=True
            async for chunk in response.aiter_raw():
                await send({'type':'http.response.body','body':chunk,'more_body':True})
            await send({'type':'http.response.body','body':b''})
        finally:
            await response.aclose()
    except httpx.HTTPError:
        if started:
            raise
        await reject(502)
