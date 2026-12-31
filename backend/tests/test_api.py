import os
import pytest
from fastapi.testclient import TestClient
from backend.main import create_app

def database_for_test(tmp_path, filename):
    # Set only for a disposable PostgreSQL database: tests create demo records.
    return os.environ.get("TEST_POSTGRES_URL") or f"sqlite:///{tmp_path / filename}"

@pytest.fixture
def client(tmp_path):
    with TestClient(create_app(database_for_test(tmp_path, "test.db"), False)) as c:
        yield c

def auth(user="alice"):
    return {"X-Demo-User":user}

def create(c):
    r=c.post("/api/documents",headers=auth(),json={"title":"Review draft"})
    assert r.status_code==201
    return r.json()

def share(c,d,role="editor"):
    return c.put(f"/api/documents/{d['id']}/shares",headers=auth(),json={"email":"bob@example.com","role":role})

def formatted():
    return {"type":"doc","content":[{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Plan"}]},{"type":"paragraph","content":[{"type":"text","text":"Important","marks":[{"type":"bold"},{"type":"italic"},{"type":"underline"}]}]},{"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"first"}]}]}]}]}

def test_save_and_reopen_persists(tmp_path):
    url=database_for_test(tmp_path, "persistent.db")
    with TestClient(create_app(url,False)) as c:
        d=create(c); path=f"/api/documents/{d['id']}"
        r=c.put(path,headers=auth(),json={"title":"Renamed","content":formatted(),"revision":1})
        assert r.status_code==200 and r.json()["revision"]==2
        assert share(c,d,"viewer").status_code==200
    with TestClient(create_app(url,False)) as c:
        r=c.get(path,headers=auth("bob"))
        assert r.status_code==200
        assert r.json()["content"]==formatted() and r.json()["title"]=="Renamed" and r.json()["role"]=="viewer"

def test_owner_editor_viewer_revocation(client):
    c=client;d=create(c);path=f"/api/documents/{d['id']}"
    assert c.get(path,headers=auth("bob")).status_code==404
    assert c.put(path,headers=auth("casey"),json={"title":"hack","content":formatted(),"revision":1}).status_code==404
    assert share(c,d,"viewer").status_code==200
    assert any(x["id"]==d["id"] and x["role"]=="viewer" for x in c.get("/api/documents",headers=auth("bob")).json())
    assert c.put(path,headers=auth("bob"),json={"title":"No","content":formatted(),"revision":1}).status_code==403
    assert c.put(path+"/shares",headers=auth("bob"),json={"email":"casey@example.com","role":"editor"}).status_code==403
    assert share(c,d,"editor").status_code==200
    assert c.put(path,headers=auth("bob"),json={"title":"Edited","content":formatted(),"revision":1}).status_code==200
    assert c.get(path+"/shares",headers=auth("bob")).status_code==403
    assert c.delete(path+"/shares/bob",headers=auth()).status_code==204
    assert c.get(path,headers=auth("bob")).status_code==404

def test_stale_save_does_not_overwrite(client):
    d=create(client);path=f"/api/documents/{d['id']}"
    payload={"title":"First","content":formatted(),"revision":1}
    assert client.put(path,headers=auth(),json=payload).status_code==200
    assert client.put(path,headers=auth(),json={**payload,"title":"Second"}).status_code==409
    assert client.get(path,headers=auth()).json()["title"]=="First"

@pytest.mark.parametrize("name,raw,status",[
    ("note.txt",b"Hello\nworld",201),("note.md",b"# Heading\n\n**Bold**\n\n- One\n- Two",201),
    ("bad.exe",b"hello",422),("empty.txt",b"",422),("invalid.txt",b"\xff",422),("huge.txt",b"x"*65537,422)
])
def test_import(client,name,raw,status):
    r=client.post("/api/import",headers=auth(),files={"file":(name,raw,"application/octet-stream")})
    assert r.status_code==status
    if status==201:
        d=r.json();assert d["title"]=="note"
        if name.endswith(".md"):
            assert d["content"]["content"][0]["type"]=="heading"
            assert d["content"]["content"][1]["content"][0]["marks"]==[{"type":"bold"}]
            assert d["content"]["content"][2]["type"]=="bulletList"
        else: assert d["content"]["content"][1]["content"][0]["text"]=="world"

def test_auth_and_validation(client):
    assert client.get("/api/documents").status_code==401
    assert client.get("/api/documents",headers=auth("stranger")).status_code==401
    assert client.post("/api/documents",headers=auth(),json={"title":"  "}).status_code==422
    d=create(client);path=f"/api/documents/{d['id']}"
    assert client.put(path+"/shares",headers=auth(),json={"email":"missing@example.com","role":"editor"}).status_code==404
    assert client.put(path+"/shares",headers=auth(),json={"email":"alice@example.com","role":"editor"}).status_code==422
    for content in [{"type":"doc","content":[{"type":"script"}]}, {"type":"doc","content":[{"type":[]}]}]:
        assert client.put(path,headers=auth(),json={"title":"Bad","content":content,"revision":1}).status_code==422
