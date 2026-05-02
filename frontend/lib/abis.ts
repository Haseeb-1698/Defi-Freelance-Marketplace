export const MILESTONE_ESCROW_ABI = [
  {
    name: "arbitrator",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
  },
  {
    name: "fund",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [],
    outputs: [],
  },
  {
    name: "submitDeliverable",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "milestoneId", type: "uint256" },
      { name: "uri", type: "string" },
      { name: "hash", type: "bytes32" },
    ],
    outputs: [],
  },
  {
    name: "approveMilestone",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [{ name: "milestoneId", type: "uint256" }],
    outputs: [],
  },
  {
    name: "openDispute",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "milestoneId", type: "uint256" },
      { name: "reasonURI", type: "string" },
    ],
    outputs: [],
  },
  {
    name: "resolveDispute",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "milestoneId", type: "uint256" },
      { name: "awardToFreelancer", type: "bool" },
    ],
    outputs: [],
  },
  {
    name: "consentCancel",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [],
    outputs: [],
  },
  {
    name: "milestoneCount",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "getMilestone",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "id", type: "uint256" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "amount", type: "uint128" },
          { name: "dueDate", type: "uint64" },
          { name: "description", type: "string" },
          { name: "deliverableURI", type: "string" },
          { name: "deliverableHash", type: "bytes32" },
          { name: "state", type: "uint8" },
        ],
      },
    ],
  },
  {
    name: "escrowState",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
  },
  // Events
  {
    name: "Funded",
    type: "event",
    inputs: [{ name: "totalAmount", type: "uint256", indexed: false }],
  },
  {
    name: "DeliverableSubmitted",
    type: "event",
    inputs: [
      { name: "milestoneId", type: "uint256", indexed: true },
      { name: "uri", type: "string", indexed: false },
      { name: "hash", type: "bytes32", indexed: false },
    ],
  },
  {
    name: "MilestoneApproved",
    type: "event",
    inputs: [
      { name: "milestoneId", type: "uint256", indexed: true },
      { name: "amount", type: "uint256", indexed: false },
    ],
  },
] as const;

export const ESCROW_FACTORY_ABI = [
  {
    name: "createEscrow",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "jobId", type: "uint256" },
      { name: "client", type: "address" },
      { name: "freelancer", type: "address" },
      { name: "arbitrator", type: "address" },
      { name: "token", type: "address" },
      {
        name: "milestoneInputs",
        type: "tuple[]",
        components: [
          { name: "amount", type: "uint128" },
          { name: "dueDate", type: "uint64" },
          { name: "description", type: "string" },
        ],
      },
    ],
    outputs: [{ name: "escrow", type: "address" }],
  },
  {
    name: "EscrowCreated",
    type: "event",
    inputs: [
      { name: "jobId", type: "uint256", indexed: true },
      { name: "escrowAddress", type: "address", indexed: true },
      { name: "client", type: "address", indexed: false },
      { name: "freelancer", type: "address", indexed: false },
    ],
  },
] as const;

export const MARKETPLACE_REGISTRY_ABI = [
  {
    name: "createJob",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [{ name: "client", type: "address" }],
    outputs: [{ name: "jobId", type: "uint256" }],
  },
  {
    name: "JobCreated",
    type: "event",
    inputs: [
      { name: "jobId", type: "uint256", indexed: true },
      { name: "client", type: "address", indexed: true },
    ],
  },
  {
    name: "getJob",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "jobId", type: "uint256" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "client", type: "address" },
          { name: "freelancer", type: "address" },
          { name: "escrowAddress", type: "address" },
          { name: "status", type: "uint8" },
        ],
      },
    ],
  },
] as const;

export const ERC20_ABI = [
  {
    name: "approve",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    name: "balanceOf",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "allowance",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;
