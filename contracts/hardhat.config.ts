import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import * as dotenv from "dotenv";

dotenv.config();

const localRpcUrl = process.env.ETH_RPC_URL ?? "http://127.0.0.1:8545";
const deployerPrivateKey = process.env.DEPLOYER_PRIVATE_KEY ?? "";
const localAccounts = deployerPrivateKey ? [deployerPrivateKey] : [];

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: { enabled: true, runs: 200 },
    },
  },
  networks: {
    hardhat: {
      chainId: 1337,
      blockGasLimit: 30000000,
    },
    localhost: {
      url: localRpcUrl,
      chainId: 1337,
      accounts: localAccounts,
    },
    ganache: {
      url: localRpcUrl,
      chainId: 1337,
      accounts: localAccounts,
    },
    sepolia: {
      url: process.env.SEPOLIA_RPC_URL ?? "",
      accounts: localAccounts,
    },
  },
  etherscan: {
    apiKey: process.env.ETHERSCAN_API_KEY ?? "",
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
};

export default config;
