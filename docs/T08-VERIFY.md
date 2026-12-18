# 과제 8 패스키 인증 검증 기록

- 실행 시각: 2026-12-18 10:48
- 대상: `http://localhost:5055`
- 방법: Chromium 가상 인증기(Chrome DevTools Protocol `WebAuthn` 도메인)로 실제 브라우저 WebAuthn API를 호출
- 계정: A=`seongeun_18104746`, B=`tester_18104746` — 모두 이번 검증을 위해 새로 만든 계정
- 세션 쿠키 값은 앞 6자만 남기고 가렸다. 비밀번호 입력 칸은 어디에도 없다.

## 요약

| 기준 | 확인 내용 | 결과 |
|---|---|---|
| T08-C15 | 비로그인 상태에서 /private는 로그인 화면으로 보내고 비공개 내용을 주지 않는다 | ✅ |
| T08-C16/C17 | 비공개 자료를 직접 요청하면 401로 거절 | ✅ |
| T08-C18 | 로그인하지 않고 받은 페이지 소스 어디에도 비공개 내용이 없다 | ✅ |
| T08-C19/C20 | 등록 요청마다 서버가 새 챌린지를 만들어 보낸다 (두 값이 다름) | ✅ |
| T08-C25 | 등록을 취소하면 화면에 안내가 나오고 서버에 계정·패스키가 저장되지 않는다 | ✅ |
| T08-C23 | 개인키는 서버로 전송되지 않는다 (요청 본문에 개인키 필드 없음) | ✅ |
| T08-C21/C24 | 등록이 끝나면 서버에 공개키가 저장되고 패스키에 이름이 붙는다 | ✅ |
| T08-C33 | 로그아웃한 뒤 같은 세션 값으로 요청하면 거절된다 | ✅ |
| T08-C27/C28 | 로그인할 때마다 서버가 새 챌린지를 만든다 (두 값이 다름) | ✅ |
| T08-C29/C30(성공) | 저장된 공개키로 서명을 확인한 뒤 로그인 성공 | ✅ |
| T08-C31 | 이미 한 번 사용한 챌린지로 다시 로그인하면 거절된다 | ✅ |
| T08-C30(실패) | 틀린 서명은 공개키 검증에서 거절된다 | ✅ |
| T08-C14 | 비공개 영역 항목이 3개 이상 | ✅ |
| T08-C42/C43 | 한 계정에 패스키 두 개, 목록에 이름과 등록 날짜가 보인다 | ✅ |
| T08-C44 | 패스키 하나를 지운 뒤 남은 하나로 들어갈 수 있다 | ✅ |
| T08-C45 | 지운 패스키로는 더 이상 들어갈 수 없다 | ✅ |
| T08-C46 | 패스키가 하나도 남지 않게 되는 삭제는 막고 화면에 이유를 알려 준다 | ✅ |
| T08-C37 | 한쪽 패스키로 들어가 다른 쪽 자료를 읽으려는 요청은 거절된다 | ✅ |
| T08-C39 | 거절 앞뒤로 반대편 자료 건수가 같다 | ✅ |
| T08-C38 | 반대 방향(B → A) 요청도 똑같이 거절된다 | ✅ |
| T08-C40 | 주소나 본문에 다른 계정을 적어도 내 자료만 돌아온다 | ✅ |
| T08-C22 | 서버에 저장된 값이 공개키(개인키 d 없음)이고 비밀번호가 아니다 | ✅ |

## 1. 로그인하지 않은 상태 (카드 1 · C15~C18)

**비로그인으로 /private 요청**

```http
GET /private
```
```http
HTTP 302

{
  "Location": "/login?next=/private"
}
```

> ✅ 통과 · T08-C15 비로그인 상태에서 /private는 로그인 화면으로 보내고 비공개 내용을 주지 않는다

**비로그인으로 비공개 자료 API 직접 요청**

```http
GET /api/private/items
```
```http
HTTP 401

{
  "error": "unauthenticated",
  "message": "로그인이 필요합니다. 패스키로 로그인해 주세요.",
  "ok": false
}
```

> ✅ 통과 · T08-C16/C17 비공개 자료를 직접 요청하면 401로 거절

비로그인 상태로 받은 `/`와 `/login` HTML에서 비공개 메모 문구 4개를 검색한 결과: 0건

> ✅ 통과 · T08-C18 로그인하지 않고 받은 페이지 소스 어디에도 비공개 내용이 없다


## 2. 등록 챌린지 (카드 2 · C19~C20)

같은 아이디로 등록 옵션을 두 번 요청한 결과

- 1차 challenge: `_sfZoQWemfWQ4H5wmFRpVpipBPn9upk7ueRx76O4050`
- 2차 challenge: `qS9zSCUOanW8pPPkoMLv-RrOzNaBIWsEo-PV2_YIbcQ`

> ✅ 통과 · T08-C19/C20 등록 요청마다 서버가 새 챌린지를 만들어 보낸다 (두 값이 다름)


## 3. 등록 취소 시 아무것도 저장되지 않음 (C25)

등록 도중 취소했을 때 화면 안내: "패스키 창이 취소되었거나 시간이 지났습니다. 서버에는 아무것도 저장되지 않았습니다."

**취소 뒤 같은 아이디로 다시 등록 옵션 요청 (계정이 만들어지지 않았다면 200)**

```http
POST /auth/register/options

{
  "username": "cancel_18104746"
}
```
```http
HTTP 200

{
  "challenge_id": "fmsSgKN86b8_1ptJwbbrtWklfZ0sEzCJ",
  "ok": true,
  "options": {
    "attestation": "none",
    "authenticatorSelection": {
      "requireResidentKey": true,
      "residentKey": "required",
      "userVerification": "preferred"
    },
    "challenge": "ps_6MXBxQHqmvep67cfuhVCaz5N_kRARSylH4D1Mndc",
    "excludeCredentials": [],
    "pubKeyCredParams": [
      {
        "alg": -8,
        "type": "public-key"
      },
      {
        "alg": -7,
        "type": "public-key"
      },
      {
        "alg": -257,
        "type": "public-key"
      }
    ],
    "rp": {
      "id": "localhost",
      "name": "SEONGEUN J. Portfolio"
    },
    "timeout": 60000,
    "user": {
      "displayName": "cancel_18104746",
      "id": "JdmhMBUWP2JtrNmBzepC1vzCF2ySZoKwgZHjeCTzeFY",
      "name": "cancel_18104746"
    }
  }
}
```

> ✅ 통과 · T08-C25 등록을 취소하면 화면에 안내가 나오고 서버에 계정·패스키가 저장되지 않는다


## 4. 계정 A 등록 (카드 2 · C21~C24)

**등록 옵션 요청**

```http
POST /auth/register/options

{
  "username": "seongeun_18104746",
  "passkey_name": "노트북 패스키"
}
```
```http
HTTP 200

{
  "challenge_id": "yrxuBONEBExXB5M76WoBVR2EqIoxMaO3",
  "ok": true,
  "options": {
    "attestation": "none",
    "authenticatorSelection": {
      "requireResidentKey": true,
      "residentKey": "required",
      "userVerification": "preferred"
    },
    "challenge": "ibZ0QOYqMdJkDG3japAE0QVpl43HocbYHJC1_QjBUbU",
    "excludeCredentials": [],
    "pubKeyCredParams": [
      {
        "alg": -8,
        "type": "public-key"
      },
      {
        "alg": -7,
        "type": "public-key"
      },
      {
        "alg": -257,
        "type": "public-key"
      }
    ],
    "rp": {
      "id": "localhost",
      "name": "SEONGEUN J. Portfolio"
    },
    "timeout": 60000,
    "user": {
      "displayName": "seongeun_18104746",
      "id": "-0eJ1jVRCTJK9wKIpTffQKYjqeXCCsWkzEVphprUxfE",
      "name": "seongeun_18104746"
    }
  }
}
```

**등록 응답 제출 (브라우저 → 서버 본문 전체)**

```http
POST /auth/register/verify
Set-Cookie: pk_sid=NReFa1…(가림); Expires=Fri, 25 Dec 2026 01:47:50 GMT; Max-Age=604800; HttpOnly; Path=/; SameSite=Lax

{
  "challenge_id": "yrxuBONEBExXB5M76WoBVR2EqIoxMaO3",
  "credential": {
    "id": "UIz66oJnlexEXoSIh56X4RNyNRzbTULuKOw_ap4RSzQ",
    "rawId": "UIz66oJnlexEXoSIh56X4RNyNRzbTULuKOw_ap4RSzQ",
    "type": "public-key",
    "authenticatorAttachment": "platform",
    "clientExtensionResults": {},
    "response": {
      "clientDataJSON": "eyJ0eXBlIjoid2ViYXV0aG4uY3JlYXRlIiwiY2hhbGxlbmdlIjoiaWJaMFFPWXFNZEprREczamFwQUUwUVZwbDQzSG9jYllISkMxX1FqQlViVSIsIm9yaWdpbiI6Imh0dHA6Ly9sb2NhbGhvc3Q6NTA1NSIsImNyb3NzT3JpZ2luIjpmYWxzZX0",
      "attestationObject": "o2NmbXRkbm9uZWdhdHRTdG10oGhhdXRoRGF0YViBSZYN5YgOjGh0NBcPZHZgW4_krrmihjLHmVzzuoMdl2NFAAAAAQECAwQFBgcIAQIDBAUGBwgAIFCM-uqCZ5XsRF6EiIeel-ETcjUc201C7ijsP2qeEUs0pAEBAycgBiFYIHAf_fNfcPEAYZAOnsAMn8hUU7eKG6JwZxTN1cdm6fAM",
      "transports": [
        "internal"
      ]
    }
  }
}
```
```http
HTTP 201

{
  "ok": true,
  "stored": {
    "credential_id": "UIz66oJnlexEXoSIh56X4RNyNRzbTULuKOw_ap4RSzQ",
    "name": "노트북 패스키",
    "public_key_cose_bytes": 42,
    "sign_count": 1
  },
  "username": "seongeun_18104746"
}
```

등록 요청 본문의 `credential.response`에 들어 있는 키: `attestationObject, clientDataJSON, transports` — 개인키 필드(privateKey, d 등)는 없다. attestationObject 안에는 공개키(COSE)만 있다.

> ✅ 통과 · T08-C23 개인키는 서버로 전송되지 않는다 (요청 본문에 개인키 필드 없음)

> ✅ 통과 · T08-C21/C24 등록이 끝나면 서버에 공개키가 저장되고 패스키에 이름이 붙는다


## 5. 패스키로 로그인 (카드 3 · C27~C33)

**로그아웃**

```http
POST /auth/logout

{}
```
```http
HTTP 200

{
  "logged_out": true,
  "ok": true
}
```

**로그아웃 전에 쓰던 세션 쿠키 값으로 다시 요청**

```http
GET /api/private/items
Cookie: pk_sid=NReFa1…(가림)
```
```http
HTTP 401

{
  "error": "unauthenticated",
  "message": "로그인이 필요합니다. 패스키로 로그인해 주세요.",
  "ok": false
}
```

> ✅ 통과 · T08-C33 로그아웃한 뒤 같은 세션 값으로 요청하면 거절된다

로그인 옵션을 두 번 요청한 결과

- 1차 challenge: `yMbNCO5yBeEebNJ4hjWZmYv35RRFBtHXSiRcbdneWX0`
- 2차 challenge: `x855z_gLk-bPte7vc1-UhmuVLbIm8lP8TqJ1O3KnxKA`

> ✅ 통과 · T08-C27/C28 로그인할 때마다 서버가 새 챌린지를 만든다 (두 값이 다름)

**로그인 옵션**

```http
POST /auth/login/options

{}
```
```http
HTTP 200

{
  "challenge_id": "lDFHZGr0FdIqxsPSIvPb5ujU0wUhKQ2K",
  "ok": true,
  "options": {
    "allowCredentials": [],
    "challenge": "WXRZKVre0o4IOgmIyGTU-eFaLzC6ft75dzwWRK50b9g",
    "rpId": "localhost",
    "timeout": 60000,
    "userVerification": "preferred"
  }
}
```

**로그인 서명 제출 → 성공**

```http
POST /auth/login/verify
Set-Cookie: pk_sid=yFMQUP…(가림); Expires=Fri, 25 Dec 2026 01:47:51 GMT; Max-Age=604800; HttpOnly; Path=/; SameSite=Lax

{
  "challenge_id": "lDFHZGr0FdIqxsPSIvPb5ujU0wUhKQ2K",
  "credential": {
    "id": "UIz66oJnlexEXoSIh56X4RNyNRzbTULuKOw_ap4RSzQ",
    "rawId": "UIz66oJnlexEXoSIh56X4RNyNRzbTULuKOw_ap4RSzQ",
    "type": "public-key",
    "authenticatorAttachment": "platform",
    "clientExtensionResults": {},
    "response": {
      "clientDataJSON": "eyJ0eXBlIjoid2ViYXV0aG4uZ2V0IiwiY2hhbGxlbmdlIjoiV1hSWktWcmUwbzRJT2dtSXlHVFUtZUZhTHpDNmZ0NzVkendXUks1MGI5ZyIsIm9yaWdpbiI6Imh0dHA6Ly9sb2NhbGhvc3Q6NTA1NSIsImNyb3NzT3JpZ2luIjpmYWxzZX0",
      "authenticatorData": "SZYN5YgOjGh0NBcPZHZgW4_krrmihjLHmVzzuoMdl2MFAAAAAg",
      "signature": "JJ0fbFr-SVOCuQaK6Ur_VgcNc3drlB9Mp7M_hxICoRCQNN3UXReReXjO9fsSXcHDJovBX3eut3ZJlMYxIWUcDw",
      "userHandle": "-0eJ1jVRCTJK9wKIpTffQKYjqeXCCsWkzEVphprUxfE"
    }
  }
}
```
```http
HTTP 200

{
  "ok": true,
  "passkey": "노트북 패스키",
  "username": "seongeun_18104746"
}
```

> ✅ 통과 · T08-C29/C30(성공) 저장된 공개키로 서명을 확인한 뒤 로그인 성공

**방금 성공한 로그인 요청을 그대로 한 번 더 보냄 (이미 사용한 챌린지 재사용)**

```http
POST /auth/login/verify

{
  "challenge_id": "lDFHZGr0FdIqxsPSIvPb5ujU0wUhKQ2K",
  "credential": {
    "id": "UIz66oJnlexEXoSIh56X4RNyNRzbTULuKOw_ap4RSzQ",
    "rawId": "UIz66oJnlexEXoSIh56X4RNyNRzbTULuKOw_ap4RSzQ",
    "type": "public-key",
    "authenticatorAttachment": "platform",
    "clientExtensionResults": {},
    "response": {
      "clientDataJSON": "eyJ0eXBlIjoid2ViYXV0aG4uZ2V0IiwiY2hhbGxlbmdlIjoiV1hSWktWcmUwbzRJT2dtSXlHVFUtZUZhTHpDNmZ0NzVkendXUks1MGI5ZyIsIm9yaWdpbiI6Imh0dHA6Ly9sb2NhbGhvc3Q6NTA1NSIsImNyb3NzT3JpZ2luIjpmYWxzZX0",
      "authenticatorData": "SZYN5YgOjGh0NBcPZHZgW4_krrmihjLHmVzzuoMdl2MFAAAAAg",
      "signature": "JJ0fbFr-SVOCuQaK6Ur_VgcNc3drlB9Mp7M_hxICoRCQNN3UXReReXjO9fsSXcHDJovBX3eut3ZJlMYxIWUcDw",
      "userHandle": "-0eJ1jVRCTJK9wKIpTffQKYjqeXCCsWkzEVphprUxfE"
    }
  }
}
```
```http
HTTP 400

{
  "error": "bad_challenge",
  "message": "만료되었거나 이미 사용한 챌린지입니다. 다시 로그인해 주세요.",
  "ok": false
}
```

> ✅ 통과 · T08-C31 이미 한 번 사용한 챌린지로 다시 로그인하면 거절된다

**서명 한 글자를 바꿔 보낸 로그인 → 실패**

```http
POST /auth/login/verify

{
  "challenge_id": "GuPqg96qmFpo5N0LLctBkyRQ1wPzlYZv",
  "credential": {
    "id": "UIz66oJnlexEXoSIh56X4RNyNRzbTULuKOw_ap4RSzQ",
    "rawId": "UIz66oJnlexEXoSIh56X4RNyNRzbTULuKOw_ap4RSzQ",
    "type": "public-key",
    "authenticatorAttachment": "platform",
    "clientExtensionResults": {},
    "response": {
      "clientDataJSON": "eyJ0eXBlIjoid2ViYXV0aG4uZ2V0IiwiY2hhbGxlbmdlIjoiTzZQMndQbVRncmhTdmtTZXJHNkV4eU04c2Y3WEt2N2VJV0dTT3ZkdHIzayIsIm9yaWdpbiI6Imh0dHA6Ly9sb2NhbGhvc3Q6NTA1NSIsImNyb3NzT3JpZ2luIjpmYWxzZX0",
      "authenticatorData": "SZYN5YgOjGh0NBcPZHZgW4_krrmihjLHmVzzuoMdl2MFAAAAAw",
      "signature": "AWvmLUaz38o7gE1rS9yxXEPWetLJ7neGHC9k_c1TqX1ApsGy3oZYhMOGKECuNIv4BLWtJgrgs_4pfveTJuZWDw",
      "userHandle": "-0eJ1jVRCTJK9wKIpTffQKYjqeXCCsWkzEVphprUxfE"
    }
  }
}
```
```http
HTTP 401

{
  "error": "verification_failed",
  "message": "서명 검증에 실패했습니다.",
  "ok": false
}
```

> ✅ 통과 · T08-C30(실패) 틀린 서명은 공개키 검증에서 거절된다


## 6. 세션 방식과 비공개 자료

로그인 후 사용자 식별은 **서버 세션** 방식이다. 쿠키 `pk_sid`에는 무작위 토큰만 있고 (HttpOnly, SameSite=Lax, 배포 시 Secure), DB에는 토큰의 SHA-256 해시만 저장된다. 로그아웃하면 DB 행을 지운다.

**계정 A로 비공개 자료 조회**

```http
GET /api/private/items
```
```http
HTTP 200

{
  "count": 3,
  "items": [
    {
      "body": "SEOUL GUARDIANS 2차 발표 전까지 ERD 정규화와 경기 일정 API 응답 형식을 정리한다. (가상의 메모)",
      "created_at": "2026-12-18T10:47:50.842557+09:00",
      "id": 23,
      "title": "준비 중인 프로젝트 메모"
    },
    {
      "body": "네트워크 구축·운영, 보안 관제 자동화, 클라우드 인프라. 직무별로 필요한 자격과 실습을 표로 정리 중. (가상의 메모)",
      "created_at": "2026-12-18T10:47:50.842557+09:00",
      "id": 24,
      "title": "관심 분야 정리"
    },
    {
      "body": "이번 주: VLAN 실습 2회, 패스키 인증 구현. 다음 주: 라우팅 프로토콜 복습, 포트폴리오 문구 다듬기. (가상의 메모)",
      "created_at": "2026-12-18T10:47:50.842557+09:00",
      "id": 25,
      "title": "주간 회고"
    }
  ],
  "ok": true,
  "owner": "seongeun_18104746"
}
```

> ✅ 통과 · T08-C14 비공개 영역 항목이 3개 이상


## 7. 패스키 두 개 등록 · 하나 삭제 (카드 4 · C42~C46)

**두 번째 패스키 등록**

```http
POST /auth/passkeys/verify

{
  "challenge_id": "zhisVNtZmzI0JY5J_hICrhpYgnhcSZsQ",
  "credential": {
    "id": "uChgWnwHq5FH7-sYccnht-FDrNhff0dVka5ZrNaOKzE",
    "rawId": "uChgWnwHq5FH7-sYccnht-FDrNhff0dVka5ZrNaOKzE",
    "type": "public-key",
    "authenticatorAttachment": "platform",
    "clientExtensionResults": {},
    "response": {
      "clientDataJSON": "eyJ0eXBlIjoid2ViYXV0aG4uY3JlYXRlIiwiY2hhbGxlbmdlIjoiOEZIQUJvYkNTazVuMmpMZE9oZlZaRnlybUNJSlRBU21qVHpKX0RuTGNsUSIsIm9yaWdpbiI6Imh0dHA6Ly9sb2NhbGhvc3Q6NTA1NSIsImNyb3NzT3JpZ2luIjpmYWxzZX0",
      "attestationObject": "o2NmbXRkbm9uZWdhdHRTdG10oGhhdXRoRGF0YViBSZYN5YgOjGh0NBcPZHZgW4_krrmihjLHmVzzuoMdl2NFAAAAAQECAwQFBgcIAQIDBAUGBwgAILgoYFp8B6uRR-_rGHHJ4bfhQ6zYX39HVZGuWazWjisxpAEBAycgBiFYIHk8qy_ntVEKoqv0CMjjXer868UwMjJcQsadyDgeCDSh",
      "transports": [
        "internal"
      ]
    }
  }
}
```
```http
HTTP 201

{
  "ok": true,
  "passkey": {
    "backed_up": false,
    "created_at": "2026-12-18T10:47:55.344109+09:00",
    "id": 10,
    "last_used_at": null,
    "name": "휴대폰 패스키"
  }
}
```

**패스키 목록**

```http
GET /api/passkeys
```
```http
HTTP 200

{
  "ok": true,
  "passkeys": [
    {
      "backed_up": false,
      "created_at": "2026-12-18T10:47:50.842557+09:00",
      "id": 9,
      "last_used_at": "2026-12-18T10:47:54.483715+09:00",
      "name": "노트북 패스키"
    },
    {
      "backed_up": false,
      "created_at": "2026-12-18T10:47:55.344109+09:00",
      "id": 10,
      "last_used_at": null,
      "name": "휴대폰 패스키"
    }
  ]
}
```

> ✅ 통과 · T08-C42/C43 한 계정에 패스키 두 개, 목록에 이름과 등록 날짜가 보인다

**첫 번째 패스키('노트북 패스키') 삭제**

```http
DELETE /api/passkeys/9
```
```http
HTTP 200

{
  "deleted": 9,
  "ok": true,
  "remaining": 1
}
```

**남은 패스키로 로그인**

```http
POST /auth/login/verify
```
```http
HTTP 200

{
  "ok": true,
  "passkey": "휴대폰 패스키",
  "username": "seongeun_18104746"
}
```

> ✅ 통과 · T08-C44 패스키 하나를 지운 뒤 남은 하나로 들어갈 수 있다

**삭제한 패스키(노트북)로 로그인 시도**

```http
POST /auth/login/verify
```
```http
HTTP 401

{
  "error": "unknown_credential",
  "message": "등록되지 않았거나 삭제된 패스키입니다.",
  "ok": false
}
```

> ✅ 통과 · T08-C45 지운 패스키로는 더 이상 들어갈 수 없다

**하나 남은 패스키(휴대폰) 삭제 시도**

```http
DELETE /api/passkeys/10
```
```http
HTTP 409

{
  "error": "last_passkey",
  "message": "마지막 패스키는 삭제할 수 없습니다. 다른 패스키를 먼저 추가해 주세요.",
  "ok": false
}
```

화면에서 마지막 패스키의 삭제 버튼을 눌렀을 때 안내: "마지막 패스키는 삭제할 수 없습니다. 다른 패스키를 먼저 추가해 주세요."

> ✅ 통과 · T08-C46 패스키가 하나도 남지 않게 되는 삭제는 막고 화면에 이유를 알려 준다


## 8. 계정 B와 교차 접근 (카드 5 · C36~C40)

**계정 B로 비공개 자료 조회**

```http
GET /api/private/items
```
```http
HTTP 200

{
  "count": 3,
  "items": [
    {
      "body": "SEOUL GUARDIANS 2차 발표 전까지 ERD 정규화와 경기 일정 API 응답 형식을 정리한다. (가상의 메모)",
      "created_at": "2026-12-18T10:48:00.619263+09:00",
      "id": 26,
      "title": "준비 중인 프로젝트 메모"
    },
    {
      "body": "네트워크 구축·운영, 보안 관제 자동화, 클라우드 인프라. 직무별로 필요한 자격과 실습을 표로 정리 중. (가상의 메모)",
      "created_at": "2026-12-18T10:48:00.619263+09:00",
      "id": 27,
      "title": "관심 분야 정리"
    },
    {
      "body": "이번 주: VLAN 실습 2회, 패스키 인증 구현. 다음 주: 라우팅 프로토콜 복습, 포트폴리오 문구 다듬기. (가상의 메모)",
      "created_at": "2026-12-18T10:48:00.619263+09:00",
      "id": 28,
      "title": "주간 회고"
    }
  ],
  "ok": true,
  "owner": "tester_18104746"
}
```

**계정 B 전용 메모 추가**

```http
POST /api/private/items

{
  "title": "B만의 메모",
  "body": "계정 B에서만 보이는 가상의 내용"
}
```
```http
HTTP 201

{
  "item": {
    "body": "계정 B에서만 보이는 가상의 내용",
    "created_at": "2026-12-18T10:48:00.745971+09:00",
    "id": 29,
    "title": "B만의 메모"
  },
  "ok": true
}
```

**(교차 시도 전) 계정 B 자료 건수**

```http
GET /api/private/items
```
```http
HTTP 200

{
  "count": 4,
  "items": [
    {
      "body": "SEOUL GUARDIANS 2차 발표 전까지 ERD 정규화와 경기 일정 API 응답 형식을 정리한다. (가상의 메모)",
      "created_at": "2026-12-18T10:48:00.619263+09:00",
      "id": 26,
      "title": "준비 중인 프로젝트 메모"
    },
    {
      "body": "네트워크 구축·운영, 보안 관제 자동화, 클라우드 인프라. 직무별로 필요한 자격과 실습을 표로 정리 중. (가상의 메모)",
      "created_at": "2026-12-18T10:48:00.619263+09:00",
      "id": 27,
      "title": "관심 분야 정리"
    },
    {
      "body": "이번 주: VLAN 실습 2회, 패스키 인증 구현. 다음 주: 라우팅 프로토콜 복습, 포트폴리오 문구 다듬기. (가상의 메모)",
      "created_at": "2026-12-18T10:48:00.619263+09:00",
      "id": 28,
      "title": "주간 회고"
    },
    {
      "body": "계정 B에서만 보이는 가상의 내용",
      "created_at": "2026-12-18T10:48:00.745971+09:00",
      "id": 29,
      "title": "B만의 메모"
    }
  ],
  "ok": true,
  "owner": "tester_18104746"
}
```

**계정 seongeun_18104746 세션으로 B의 자료 #26 읽기 시도**

```http
GET /api/private/items/26
```
```http
HTTP 404

{
  "error": "not_found",
  "message": "자료를 찾을 수 없습니다.",
  "ok": false
}
```

**계정 seongeun_18104746 세션으로 B의 자료 #26 삭제 시도**

```http
DELETE /api/private/items/26
```
```http
HTTP 404

{
  "error": "not_found",
  "message": "자료를 찾을 수 없습니다.",
  "ok": false
}
```

**(교차 시도 후) 계정 B 자료 건수**

```http
GET /api/private/items
```
```http
HTTP 200

{
  "count": 4,
  "items": [
    {
      "body": "SEOUL GUARDIANS 2차 발표 전까지 ERD 정규화와 경기 일정 API 응답 형식을 정리한다. (가상의 메모)",
      "created_at": "2026-12-18T10:48:00.619263+09:00",
      "id": 26,
      "title": "준비 중인 프로젝트 메모"
    },
    {
      "body": "네트워크 구축·운영, 보안 관제 자동화, 클라우드 인프라. 직무별로 필요한 자격과 실습을 표로 정리 중. (가상의 메모)",
      "created_at": "2026-12-18T10:48:00.619263+09:00",
      "id": 27,
      "title": "관심 분야 정리"
    },
    {
      "body": "이번 주: VLAN 실습 2회, 패스키 인증 구현. 다음 주: 라우팅 프로토콜 복습, 포트폴리오 문구 다듬기. (가상의 메모)",
      "created_at": "2026-12-18T10:48:00.619263+09:00",
      "id": 28,
      "title": "주간 회고"
    },
    {
      "body": "계정 B에서만 보이는 가상의 내용",
      "created_at": "2026-12-18T10:48:00.745971+09:00",
      "id": 29,
      "title": "B만의 메모"
    }
  ],
  "ok": true,
  "owner": "tester_18104746"
}
```

> ✅ 통과 · T08-C37 한쪽 패스키로 들어가 다른 쪽 자료를 읽으려는 요청은 거절된다

> ✅ 통과 · T08-C39 거절 앞뒤로 반대편 자료 건수가 같다

**계정 B 세션으로 seongeun_18104746의 자료 #23 읽기 시도**

```http
GET /api/private/items/23
```
```http
HTTP 404

{
  "error": "not_found",
  "message": "자료를 찾을 수 없습니다.",
  "ok": false
}
```

> ✅ 통과 · T08-C38 반대 방향(B → A) 요청도 똑같이 거절된다

**주소에 다른 계정(username=tester_18104746)을 적어 보낸 요청**

```http
GET /api/private/items?user_id=1&username=tester_18104746
```
```http
HTTP 200

{
  "count": 3,
  "items": [
    {
      "body": "SEOUL GUARDIANS 2차 발표 전까지 ERD 정규화와 경기 일정 API 응답 형식을 정리한다. (가상의 메모)",
      "created_at": "2026-12-18T10:47:50.842557+09:00",
      "id": 23,
      "title": "준비 중인 프로젝트 메모"
    },
    {
      "body": "네트워크 구축·운영, 보안 관제 자동화, 클라우드 인프라. 직무별로 필요한 자격과 실습을 표로 정리 중. (가상의 메모)",
      "created_at": "2026-12-18T10:47:50.842557+09:00",
      "id": 24,
      "title": "관심 분야 정리"
    },
    {
      "body": "이번 주: VLAN 실습 2회, 패스키 인증 구현. 다음 주: 라우팅 프로토콜 복습, 포트폴리오 문구 다듬기. (가상의 메모)",
      "created_at": "2026-12-18T10:47:50.842557+09:00",
      "id": 25,
      "title": "주간 회고"
    }
  ],
  "ok": true,
  "owner": "seongeun_18104746"
}
```

**본문에 다른 계정을 적어 보낸 쓰기 요청**

```http
POST /api/private/items

{
  "user_id": 1,
  "username": "tester_18104746",
  "title": "본문에 B를 적은 메모",
  "body": "user_id와 username은 무시된다"
}
```
```http
HTTP 201

{
  "item": {
    "body": "user_id와 username은 무시된다",
    "created_at": "2026-12-18T10:48:00.821354+09:00",
    "id": 30,
    "title": "본문에 B를 적은 메모"
  },
  "ok": true
}
```

> ✅ 통과 · T08-C40 주소나 본문에 다른 계정을 적어도 내 자료만 돌아온다


## 9. 서버에 저장된 값 (카드 2 · C21~C22)

`pk_credentials` 표의 열: `id`, `user_id`, `credential_id`, `public_key`, `sign_count`, `transports`, `name`, `device_type`, `backed_up`, `created_at`, `last_used_at` — 비밀번호나 개인키를 담는 열은 없다.

```json
{
  "id": 10,
  "username": "seongeun_18104746",
  "name": "휴대폰 패스키",
  "credential_id": "b828605a7c07ab9147efeb18…",
  "public_key(COSE 풀어 보기)": {
    "kty(키 종류)": 1,
    "alg(알고리즘)": -8,
    "crv(곡선)": 6,
    "x(공개 좌표)": "793cab2fe7b5510a…"
  },
  "sign_count": 3,
  "transports": "internal",
  "created_at": "2026-12-18T10:47:55+09:00"
}
```
저장된 `public_key`를 COSE 형식으로 풀어 보면 kty=1(OKP), alg=-8(EdDSA(Ed25519)) 과 공개 좌표만 있다. 개인키 값인 d(-4)는 없다. 즉 서버에 있는 값은 **공개키**이며, 이 값만으로는 로그인할 수 없다 (로그인하려면 인증기 안의 개인키로 매번 새 챌린지에 서명해야 한다). 비밀번호도 저장하지 않는다. 키 종류는 인증기가 정한다 (실제 기기는 보통 ES256).

> ✅ 통과 · T08-C22 서버에 저장된 값이 공개키(개인키 d 없음)이고 비밀번호가 아니다

