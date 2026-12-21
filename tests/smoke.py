"""Run against a Relay simulator URL. Never supply a TMS key or live data."""
import json
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor

base = sys.argv[1].rstrip('/')

def request(path, body=None, auth=None):
    headers = {'Accept': 'application/json'}
    if auth:
        headers['Authorization'] = 'Bearer ' + auth
    payload = None
    if body is not None:
        payload = json.dumps(body).encode()
        headers['Content-Type'] = 'application/json'
    req = urllib.request.Request(base + '/api/' + path, payload, headers=headers)
    with urllib.request.urlopen(req, timeout=25) as res:
        return json.load(res)

if __name__ == '__main__':
    with urllib.request.urlopen(base+'/', timeout=25) as root:
        assert root.status == 200 and b'Relay' in root.read()
    assert request('health') == dict(mode='simulator',external_tms=False,eval_enabled=True)
    print('Unauthenticated page and health OK')
    key = request('demo', {'empty':True})['key']
    start = request('eval/conversations', {'awb':'SIM1001','tms_api_key':key})
    assert set(start)=={'conversation_id','messages'} and start['messages'][0]['text']
    path = 'eval/conversations/' + start['conversation_id'] + '/messages'
    for text in ['Kal subah','Subah nahi, shaam ko','Haan','Haan']:
        reply = request(path,{'text':text})
        assert set(reply)=={'messages'}
    inbox = request('inbox', {}, key)['cases']
    assert len(inbox)==1 and inbox[0]['verified']['slot'].startswith('Evening')
    assert sum(e['label']=='Write submitted' for e in inbox[0]['events'])==1
    print('Both evaluation paths OK. Saw one verified evening update after two confirmations.')
    def run(scenario):
        output = request('replay',{'scenario':scenario},key)
        assert output['passed'], scenario
        return scenario,output['writes'],output['s']['status']
    with ThreadPoolExecutor(max_workers=3) as threads:
        for row in threads.map(run,['lost','wrong','stop','takeover','change']):
            print(*row)
    assert len(request('inbox',{},key)['cases']) == 1
    demo = request('demo',{})['key']
    cases = request('inbox',{},demo)['cases']
    assert len(cases)==18
    print('Independent seeded workspace has 18 shipments.')
