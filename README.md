# Decentralized Freelance Marketplace

<p>
  <img src="https://img.shields.io/badge/Solidity-363636?style=flat&logo=solidity&logoColor=white" />
  <img src="https://img.shields.io/badge/Hardhat-FFF100?style=flat&logo=hardhat&logoColor=black" />
  <img src="https://img.shields.io/badge/Next.js%2014-000000?style=flat&logo=nextdotjs&logoColor=white" />
  <img src="https://img.shields.io/badge/NestJS-E0234E?style=flat&logo=nestjs&logoColor=white" />
  <img src="https://img.shields.io/badge/Prisma-2D3748?style=flat&logo=prisma&logoColor=white" />
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=flat&logo=postgresql&logoColor=white" />
  <img src="https://img.shields.io/badge/wagmi%20%2B%20RainbowKit-1C1B1F?style=flat&logo=ethereum&logoColor=white" />
  <img src="https://img.shields.io/badge/Docker-2496ED?style=flat&logo=docker&logoColor=white" />
  <img src="https://img.shields.io/badge/License-MIT-3da639?style=flat" />
</p>

A full-stack freelance marketplace where all escrow payments are secured by smart contracts on Sepolia (Ethereum testnet). Clients post milestone-based jobs, freelancers bid, and funds are held in on-chain escrow that releases per approved milestone — with dispute resolution arbitrated on-chain.

## Architecture

```
contracts/   Solidity + Hardhat  (MockUSDC, MilestoneEscrow, EscrowFactory, MarketplaceRegistry)
backend/     NestJS + Prisma + PostgreSQL  (REST API + Socket.IO)
frontend/    Next.js 14 + wagmi + RainbowKit  (React, Tailwind)
```

## Quick Start (local dev)

### Prerequisites
- Node ≥ 20, pnpm ≥ 9
- Docker & Docker Compose
- MetaMask browser extension

### 1. Install dependencies
```bash
pnpm install
```

### 2. Configure environment
```bash
cp contracts/.env.example contracts/.env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
# Fill in your SEPOLIA_RPC_URL, DEPLOYER_PRIVATE_KEY, JWT_SECRET, etc.
```

### 3. Start infrastructure (Postgres)
```bash
docker compose up postgres -d
```

### 4. Run DB migrations
```bash
cd backend && pnpm prisma:migrate
```

### 5. Start all services (dev mode)
```bash
# Terminal 1 — contracts local node
cd contracts && pnpm node

# Terminal 2 — backend
cd backend && pnpm start:dev

# Terminal 3 — frontend
cd frontend && pnpm dev
```

### 6. Deploy contracts (local)
```bash
cd contracts && pnpm deploy:local
# Copy printed addresses to backend/.env and frontend/.env.local
```

## Deploy to Sepolia

```bash
cd contracts && pnpm deploy:sepolia
# Verify on Etherscan with the printed command
```

## Demo Flow (10 steps)

1. Seed: deploy MockUSDC + EscrowFactory + MarketplaceRegistry; mint USDC to demo client.
2. Client connects MetaMask → signs in with SIWE → posts a job with 3 milestones.
3. Freelancer connects, browses the marketplace, submits a bid.
4. Client accepts bid → frontend calls `EscrowFactory.createEscrow` → indexer mirrors on-chain state.
5. Client approves USDC allowance + calls `escrow.fund()`.
6. Freelancer uploads deliverable to IPFS, calls `submitDeliverable(0, uri, hash)`.
7. Client approves milestone 0 → funds auto-release → UI updates via Socket.IO.
8. On milestone 1, client opens dispute with reason CID.
9. Admin (arbitrator wallet) opens `/admin`, resolves dispute in freelancer's favour.
10. Final milestone approved → contract completes → both parties leave reviews.

## Running Tests

```bash
# Contracts
cd contracts && pnpm test

# Backend
cd backend && pnpm test
```

## Authors

Built by **[Muhammad Haseeb](https://github.com/Haseeb-1698)** and **[Asad Khurshid](https://github.com/Asad-Khurshid1585)**.

## License

Released under the [MIT License](./LICENSE).
