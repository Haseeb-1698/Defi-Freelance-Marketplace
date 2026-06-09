# DeFi Freelance Marketplace — Runbook

## Quick Start

```bash
docker compose up -d
```

Wait ~30 seconds for all services to become healthy, then open http://localhost:3000

To stop (data is preserved in Postgres volume):
```bash
docker compose down
```

---

## Services & Port Mapping

| Service    | Container port | Host port | URL                        |
|------------|---------------|-----------|----------------------------|
| Frontend   | 3000          | 3000      | http://localhost:3000      |
| Backend    | 4000          | 4000      | http://localhost:4000      |
| Hardhat    | 8545          | 8545      | http://localhost:8545      |
| PostgreSQL | 5432          | 5432      | postgresql://localhost:5432 |

---

## MetaMask Setup

Connect MetaMask to the local Hardhat node using your **existing Ganache network** (no changes needed):

| Field    | Value                    |
|----------|--------------------------|
| RPC URL  | http://127.0.0.1:8545    |
| Chain ID | 1337                     |
| Symbol   | ETH                      |

> The app uses your existing MetaMask "Ganache" network entry — it points to the same port.

---

## Contract Deployment

Contracts are **auto-deployed on every backend startup** by `ChainDeployService`.  
Addresses are deterministic (same deployer + fresh Hardhat node = same addresses every time):

| Contract            | Address                                      |
|---------------------|----------------------------------------------|
| MockUSDC            | `0x5FbDB2315678afecb367f032d93F642f64180aa3` |
| MilestoneEscrow     | `0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512` |
| MarketplaceRegistry | `0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0` |
| EscrowFactory       | `0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9` |
| Arbitrator          | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` |

Live addresses are always available at: **GET http://localhost:4000/chain/config**

---

## Deployer Account (Hardhat Account #0)

```
Address:     0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
Private key: 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```

Pre-funded with 10,000 ETH and 100,000 mUSDC on every fresh Hardhat node start.

---

## Getting Test Tokens (mUSDC Faucet)

The Hardhat node resets on every `docker compose up`, so user wallets start with 0 mUSDC.  
Mint tokens to any wallet with this one-liner (replace the address):

```bash
docker exec defi-freelance-marketplace-backend-1 node -e "
const { ethers } = require('ethers');
const provider = new ethers.JsonRpcProvider('http://hardhat:8545');
const deployer = new ethers.Wallet('0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80', provider);
const usdc = new ethers.Contract('0x5FbDB2315678afecb367f032d93F642f64180aa3', ['function mint(address to, uint256 amount) external'], deployer);
usdc.mint('YOUR_WALLET_ADDRESS', ethers.parseUnits('10000', 6)).then(tx => tx.wait()).then(() => console.log('Minted 10000 mUSDC')).catch(console.error);
"
```

---

## After a Fresh Restart — Checklist

Because Hardhat is an in-memory blockchain, it resets on every restart:

1. `docker compose up -d` — starts all services
2. Wait for backend to log `=== Deployed contract addresses ===`
3. Clear stale DB contracts from the previous session:
   ```bash
   docker exec defi-freelance-marketplace-postgres-1 psql -U freelance -d freelance -c 'DELETE FROM "Milestone"; DELETE FROM "Contract";'
   ```
4. Mint mUSDC to your wallet (see faucet command above)
5. Switch MetaMask to the Ganache network (chain 1337, port 8545)
6. Open http://localhost:3000

---

## Rebuilding Images

Only needed when you change source code:

```bash
# Rebuild everything from scratch
docker compose build --no-cache

# Rebuild a single service
docker compose build --no-cache backend
docker compose build --no-cache frontend
docker compose build --no-cache hardhat
```

---

## Viewing Logs

```bash
docker compose logs -f               # all services
docker compose logs -f backend       # backend only
docker compose logs -f hardhat       # hardhat node
```

---

## Hardhat Configuration

- **Chain ID**: 1337
- **Block gas limit**: 30,000,000
- **RPC**: http://0.0.0.0:8545
- **Config**: `contracts/hardhat.config.ts`

---

## Key Files

| File                              | Purpose                                      |
|-----------------------------------|----------------------------------------------|
| `docker-compose.yml`              | All service definitions and env vars         |
| `backend/.env`                    | Local dev env (overridden by docker-compose) |
| `backend/docker-entrypoint.sh`    | Runs prisma db push then starts NestJS       |
| `contracts/hardhat.config.ts`     | Hardhat chain config                         |
| `contracts/package.json`          | Includes dotenv dependency (required)        |
| `frontend/lib/wagmi.ts`           | Wagmi/RainbowKit chain config                |
