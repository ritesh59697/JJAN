#!/usr/bin/env bash
# Runs the whole stack on this machine: a fork of GIWA Sepolia (reads the public RPC,
# never writes to it), the current contracts, and throwaway keys made fresh each run.
#
#   scripts/local-stack.sh            start the fork and deploy (stays in the foreground)
#   cd web && set -a && . ../cache/local/web.env && set +a && npx next dev -p 3006
#
# Env: GIWA_RPC_URL (fork source, else .env.example), LOCAL_PORT (default 8546)
set -euo pipefail
cd "$(dirname "$0")/.."
get() { sed -n "s/^$2=\([^ #]*\).*/\1/p" "$1" | head -1; }

FORK="${GIWA_RPC_URL:-$(get .env.example GIWA_RPC_URL)}"
PORT="${LOCAL_PORT:-8546}"
RPC="http://127.0.0.1:$PORT"
DIR=cache/local
mkdir -p "$DIR" && rm -f "$DIR/web.env"

MNEMONIC="$(cast wallet new-mnemonic --json | jq -r .data.mnemonic)"
anvil --fork-url "$FORK" --port "$PORT" --mnemonic "$MNEMONIC" --block-time 1 --silent &
ANVIL=$!
trap 'kill $ANVIL 2>/dev/null' EXIT
until cast chain-id --rpc-url "$RPC" >/dev/null 2>&1; do kill -0 $ANVIL; sleep 0.3; done

KEY="$(cast wallet private-key "$MNEMONIC" 0)"
CHAIN="$(cast chain-id --rpc-url "$RPC")"
# Set explicitly so nothing is picked up from .env.
PRIVATE_KEY="$KEY" MKRW=0x0000000000000000000000000000000000000000 \
  DOJANG_SCROLL="$(get .env.example DOJANG_SCROLL)" DOJANG_ATTESTER_ID="$(get .env.example DOJANG_ATTESTER_ID)" \
  forge script script/Deploy.s.sol --rpc-url "$RPC" --broadcast >"$DIR/deploy.log" 2>&1 || { cat "$DIR/deploy.log"; exit 1; }
addr() { sed -n "s/.*$1: *\(0x[0-9a-fA-F]*\).*/\1/p" "$DIR/deploy.log" | head -1; }

cat >"$DIR/web.env" <<ENV
NEXT_PUBLIC_GIWA_CHAIN_ID=$CHAIN
NEXT_PUBLIC_GIWA_RPC_URL=$RPC
NEXT_PUBLIC_GIWA_FLASHBLOCKS_RPC_URL=$RPC
NEXT_PUBLIC_FACTORY=$(addr CircleFactory)
NEXT_PUBLIC_REPUTATION=$(addr ReputationRegistry)
NEXT_PUBLIC_MKRW=$(addr 'MockKRW (mKRW)')
NEXT_PUBLIC_LEGACY_FACTORIES=$(get web/.env.local NEXT_PUBLIC_FACTORY),$(get .env.example LEGACY_FACTORIES)
ENV
cat "$DIR/web.env"
echo "ready on $RPC"
wait $ANVIL
