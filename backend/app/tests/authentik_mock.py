"""A fake Authentik for the auth tests: real RSA keys, a JWKS endpoint and a
token endpoint behind an httpx MockTransport. Named without `test_` on purpose,
so pytest doesn't collect it."""
import time

import httpx
from joserfc import jwt
from joserfc.jwk import KeySet, RSAKey

AUTHENTIK_ENV = {
    "AUTHENTIK_ISSUER": "https://auth.example.org/application/o/",
    "AUTHENTIK_APPLICATION": "bne",
    "AUTHENTIK_CLIENT_ID": "bne-client",
    "AUTHENTIK_CLIENT_SECRET": "bne-secret",
    "AUTHENTIK_REDIRECT_URI": "http://localhost/callback",
}
# Optional settings; unset unless a test sets them
AUTHENTIK_OPTIONAL_ENV = ("AUTHENTIK_PUBLIC_ISSUER",)

ISSUER = f"{AUTHENTIK_ENV['AUTHENTIK_ISSUER']}{AUTHENTIK_ENV['AUTHENTIK_APPLICATION']}/"
CLIENT_ID = AUTHENTIK_ENV["AUTHENTIK_CLIENT_ID"]
JWKS_URL = f"{ISSUER}jwks/"
TOKEN_URL = f"{AUTHENTIK_ENV['AUTHENTIK_ISSUER']}token/"


class FakeAuthentik:
    def __init__(self):
        self.key = RSAKey.generate_key(2048, parameters={"kid": "key-1"})
        self.published = [self.key]
        self.jwks_status = 200
        self.jwks_calls = 0
        self.token_status = 200
        self.token_body: dict = {
            "access_token": "access-token",
            "token_type": "Bearer",
            "expires_in": 300,
            "scope": "openid email profile",
            "refresh_token": "refresh-token",
            "id_token": "id-token",
        }
        self.token_requests: list[dict] = []
        self.network_error = False

    def rotate(self) -> RSAKey:
        """Sign with a new key and publish only that one."""
        self.key = RSAKey.generate_key(2048, parameters={"kid": f"key-{len(self.published) + 1}"})
        self.published = [self.key]
        return self.key

    def token(self, key: RSAKey | None = None, **claims) -> str:
        now = int(time.time())
        payload = {
            "iss": ISSUER,
            "aud": CLIENT_ID,
            "sub": "user-1",
            "iat": now,
            "exp": now + 300,
            "email": "user@example.org",
            "email_verified": True,
            "preferred_username": "user",
            "groups": [],
        }
        payload.update(claims)
        payload = {k: v for k, v in payload.items() if v is not None}
        key = key or self.key
        return jwt.encode({"alg": "RS256", "kid": key.kid}, payload, key)

    def handler(self, request: httpx.Request) -> httpx.Response:
        if self.network_error:
            raise httpx.ConnectError("unreachable", request=request)
        url = str(request.url)
        if url == JWKS_URL:
            self.jwks_calls += 1
            if self.jwks_status != 200:
                return httpx.Response(self.jwks_status, text="boom")
            return httpx.Response(200, json=KeySet(self.published).as_dict(private=False))
        if url == TOKEN_URL and request.method == "POST":
            self.token_requests.append(dict(httpx.QueryParams(request.content.decode())))
            if self.token_status != 200:
                return httpx.Response(self.token_status, json={"error": "invalid_grant", "secret": "upstream detail"})
            return httpx.Response(200, json=self.token_body)
        return httpx.Response(404)

    def client(self) -> httpx.AsyncClient:
        return httpx.AsyncClient(transport=httpx.MockTransport(self.handler))
