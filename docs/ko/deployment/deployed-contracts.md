# 배포된 컨트랙트 목록

모든 스마트 컨트랙트는 GIWA Sepolia (체인 ID `91342`) 테스트넷 상에 **실시간으로 배포되고 소스 코드 검증**(Source-verified)을 완료하였습니다. 아래 주소를 클릭하면 블록 탐색기에서 상세 Solidity 소스 코드를 투명하게 확인할 수 있습니다.

## 계약 주소 목록 (v1.2, 현재)

2026-12-24에 배포했습니다. 앱에서 새로 만드는 곗방은 여기에 생성됩니다.

| 컨트랙트 이름 | 온체인 지갑 주소 |
| --- | --- |
| **CircleFactory** | [`0x316c540843E9631C1D54E4B00487B158cF7CaDde`](https://sepolia-explorer.giwa.io/address/0x316c540843E9631C1D54E4B00487B158cF7CaDde) |
| **ReputationRegistry** | [`0x847692d660DDeB5eF840DC6C54DF1438c23fb017`](https://sepolia-explorer.giwa.io/address/0x847692d660DDeB5eF840DC6C54DF1438c23fb017) |
| **MockKRW (mKRW)** | [`0xAB31E406f17E5748A178fFB39756A8fCC0b0193b`](https://sepolia-explorer.giwa.io/address/0xAB31E406f17E5748A178fFB39756A8fCC0b0193b) |
| **Circle (로직 원본)** | [`0xC7ccCE212727d1F6e09Ac9EB4394e30a6c76d101`](https://sepolia-explorer.giwa.io/address/0xC7ccCE212727d1F6e09Ac9EB4394e30a6c76d101) |

디플로이어(배포자 계정): `0xA273683BE2B645a174164C01c71f2d035c39E7EC`

팩토리는 GIWA 도장(Dojang)의 `DojangScroll`
[`0xd5077b67dcb56caC8b270C7788FC3E6ee03F17B9`](https://sepolia-explorer.giwa.io/address/0xd5077b67dcb56caC8b270C7788FC3E6ee03F17B9)에서 인증 주소를 조회합니다.

{% hint style="info" %}
**버전 1.2에서는 납입 점수가 새로 시작됩니다.** 새 레지스트리를 사용하므로 모든 지갑이 0에서 시작합니다. 버전 1과 1.1의 점수는 옮겨지지 않으며, 아래 이전 레지스트리에 그대로 남아 누구나 조회할 수 있습니다. 테스트 원화도 새 토큰이라 잔액이 0에서 시작하며, 무료로 다시 받을 수 있습니다.
{% endhint %}

## 이전 버전 (계속 작동)

아래 컨트랙트는 계속 가동 및 검증 상태이며, 여기에서 만든 곗방도 앱에서 열립니다.

### v1.1 (2026-11-21)

인증 멤버 전용 곗방을 추가한 버전입니다.

| 컨트랙트 이름 | 온체인 주소 |
| --- | --- |
| **CircleFactory** | [`0xdA23dDaf30d5945B3C4850EAF800d65F44048b80`](https://sepolia-explorer.giwa.io/address/0xdA23dDaf30d5945B3C4850EAF800d65F44048b80) |
| **ReputationRegistry** | [`0x06E2a99C9A18f7a1f19Cb8312533b8feCb7Ab93a`](https://sepolia-explorer.giwa.io/address/0x06E2a99C9A18f7a1f19Cb8312533b8feCb7Ab93a) |
| **MockKRW (mKRW)**, v1과 공용 | [`0x6F82D1b448C3e742e2Da3455611c268C6D72f53B`](https://sepolia-explorer.giwa.io/address/0x6F82D1b448C3e742e2Da3455611c268C6D72f53B) |
| **Circle (로직 원본)** | [`0x35a93A81E5e6f22c208f315E33B4a51859b74c5C`](https://sepolia-explorer.giwa.io/address/0x35a93A81E5e6f22c208f315E33B4a51859b74c5C) |

### v1 (2026-07-24)

| 컨트랙트 이름 | 온체인 주소 |
| --- | --- |
| **CircleFactory** | [`0x7f01efFDbEe10d31f300E2b3Fed000C061940551`](https://sepolia-explorer.giwa.io/address/0x7f01efFDbEe10d31f300E2b3Fed000C061940551) |
| **ReputationRegistry** | [`0x0cd53f090471d4aD3f14bEFaC1F60D7F3F076204`](https://sepolia-explorer.giwa.io/address/0x0cd53f090471d4aD3f14bEFaC1F60D7F3F076204) |
| **Circle (로직 원본)** | [`0xf2b12af647ecf2341960e901e4ee8ba55639377b`](https://sepolia-explorer.giwa.io/address/0xf2b12af647ecf2341960e901e4ee8ba55639377b) |

## 데모 테스트용 곗방 정보

블록 탐색기에서 직접 확인할 수 있는 곗방 4개입니다. 모두 저희 테스트 지갑으로 직접 돌린 것이며, 실제 사용자 활동이 아닙니다. 앱에서는 데모로 표시됩니다.

### 3인 곗방 (v1.2)

[`0x5BAF83a176FBadD960b5BeFdc1bD9a640c1fc143`](https://sepolia-explorer.giwa.io/address/0x5BAF83a176FBadD960b5BeFdc1bD9a640c1fc143)

| 구분 | 정보 및 세부 사항 |
| --- | --- |
| 규칙 조건 | 라운드당 납입액: 100,000 mKRW · 보증금: 50,000 mKRW · 라운드 시간: 60초 · 총 3라운드 |
| 현재 상태 | 종료 및 정산 완료: 300,000 mKRW씩 3회 지급, 보증금 3건 인출, 토큰 잔액 `0` |
| 안전한 나가기 | 시작 전에 멤버 1명이 나가 보증금 전액을 돌려받은 뒤 다시 참여 |

### 도장 인증 3인 곗방 (v1.1, GIWA Dojang)

[`0x6E58025fA5848644315E9c7433B929FF969A5236`](https://sepolia-explorer.giwa.io/address/0x6E58025fA5848644315E9c7433B929FF969A5236)

| 구분 | 정보 및 세부 사항 |
| --- | --- |
| 규칙 조건 | 라운드당 납입액: 100,000 mKRW · 보증금: 50,000 mKRW · 총 3라운드 · 인증 멤버 전용 (GIWA Dojang) |
| 현재 상태 | 진행 중(Active) — 도장(Dojang) 인증 데모 멤버 3명 참여 완료, 1라운드 곗돈(300,000 mKRW) 전액 예치 완료 |

### 3인 곗방 (v1)

[`0x23b3B64C57E721D1f21Dcb429e7d709A9732A108`](https://sepolia-explorer.giwa.io/address/0x23b3B64C57E721D1f21Dcb429e7d709A9732A108)

| 구분 | 정보 및 세부 사항 |
| --- | --- |
| 규칙 조건 | 라운드당 납입액: 100,000 mKRW · 보증금: 50,000 mKRW · 라운드 시간: 60초 · 총 3라운드 |
| 현재 상태 | 종료(Finished) — 3개 라운드 전부 마감 완료, 각 멤버가 정확히 한 번씩 곗돈 수령 |
| 라운드 1 | `0xA273…E7EC`에게 총 300,000 mKRW 지급 완료 ([tx 상세](https://sepolia-explorer.giwa.io/tx/0xbaa35cd44cae0c4a7680457168170787a3fb6677b8fcbcfb94ac85cefad04caf)) |
| 현재 잔액 | 50,000 mKRW — 아직 인출하지 않은 멤버 1명의 보증금입니다. `obligations()` 호출 결과가 이 금액과 정확히 일치하므로, 자금 지급 능력 불변식(Solvency Invariant)이 테스트뿐 아니라 온체인 상에서도 실제로 성립함을 확인할 수 있습니다. |

### 2인 곗방 (데모 영상에 등장하는 곗방)

[`0x4a63320923cc0395bb9E3FC9b319C64854676724`](https://sepolia-explorer.giwa.io/address/0x4a63320923cc0395bb9E3FC9b319C64854676724)

| 구분 | 정보 및 세부 사항 |
| --- | --- |
| 규칙 조건 | 라운드당 납입액: 100,000 mKRW · 보증금: 50,000 mKRW · 라운드 시간: 60초 · 총 2라운드 |
| 현재 상태 | 종료 및 완전 정산 완료 — 2회 지급 및 보증금 2건 인출까지 모두 마쳐 토큰 잔액 `0` |

{% hint style="success" %}
위의 모든 주소는 블록체인 탐색기 상에서 초록색 **Verified** 체크 표시를 획득하였습니다. 배포된 바이트코드가 깃허브에 게시된 Solidity 소스 코드와 정확히 일치함을 확인하는 공인 마크입니다.
{% endhint %}

## 빠른 조회 확인 방법 (Foundry cast 활용)

배포된 컨트랙트는 표준 이더리움 호환 API를 지원하므로 [Foundry](https://getfoundry.sh)의 `cast` 명령어로 즉시 조회해 볼 수 있습니다:

```bash
# 생성된 총 곗방의 개수 조회
cast call 0x316c540843E9631C1D54E4B00487B158cF7CaDde \
  "circleCount()(uint256)" --rpc-url https://sepolia-rpc.giwa.io/

# 테스트 스테이블코인의 심볼 조회
cast call 0xAB31E406f17E5748A178fFB39756A8fCC0b0193b \
  "symbol()(string)" --rpc-url https://sepolia-rpc.giwa.io/
```

## 테스트 토큰 충전 방법 (CLI 활용)

`MockKRW` 토큰은 별도의 제한이 없는 오픈 수도꼭지(Faucet) 함수를 탑재하고 있어 누구나 테스트 자금을 수령할 수 있습니다:

```bash
# 본인 주소로 1,000,000 mKRW (소수점 18자리) 발행
cast send 0xAB31E406f17E5748A178fFB39756A8fCC0b0193b \
  "faucet(uint256)" 1000000000000000000000000 \
  --rpc-url https://sepolia-rpc.giwa.io/ --private-key <테스트넷_개인키>
```
