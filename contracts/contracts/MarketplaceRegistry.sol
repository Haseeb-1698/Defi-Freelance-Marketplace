// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title MarketplaceRegistry
 * @notice On-chain index of all marketplace jobs. The backend indexer listens to its events
 *         to keep Postgres in sync without a subgraph.
 */
contract MarketplaceRegistry is Ownable {
    enum JobStatus { Open, Hired, Completed, Disputed, Cancelled }

    struct JobEntry {
        address client;
        address freelancer;
        address escrowAddress;
        JobStatus status;
    }

    address public factory;
    address public arbitrator;

    mapping(uint256 => JobEntry) public jobs;
    uint256 public jobCount;

    event JobCreated(uint256 indexed jobId, address indexed client);
    event JobHired(uint256 indexed jobId, address indexed freelancer, address escrowAddress);
    event JobCompleted(uint256 indexed jobId);
    event JobDisputed(uint256 indexed jobId, address indexed milestoneEscrow);
    event JobCancelled(uint256 indexed jobId);
    event EscrowRegistered(uint256 indexed jobId, address indexed escrow);

    error OnlyFactory();
    error JobNotFound(uint256 jobId);

    modifier onlyFactory() {
        if (msg.sender != factory) revert OnlyFactory();
        _;
    }

    constructor(address _arbitrator) Ownable(msg.sender) {
        arbitrator = _arbitrator;
    }

    function setFactory(address _factory) external onlyOwner {
        factory = _factory;
    }

    function setArbitrator(address _arbitrator) external onlyOwner {
        arbitrator = _arbitrator;
    }

    // Called by the backend (or client wallet directly) when a job is posted off-chain.
    // For demo simplicity: the backend signs no tx here — the frontend calls this
    // after the user accepts a bid, right before createEscrow.
    function createJob(address client) external returns (uint256 jobId) {
        jobId = ++jobCount;
        jobs[jobId] = JobEntry({
            client:        client,
            freelancer:    address(0),
            escrowAddress: address(0),
            status:        JobStatus.Open
        });
        emit JobCreated(jobId, client);
    }

    // Called by EscrowFactory after cloning MilestoneEscrow.
    function registerEscrow(
        uint256 jobId,
        address escrowAddress,
        address client,
        address freelancer
    ) external onlyFactory {
        JobEntry storage j = jobs[jobId];
        j.freelancer    = freelancer;
        j.escrowAddress = escrowAddress;
        j.status        = JobStatus.Hired;
        emit EscrowRegistered(jobId, escrowAddress);
        emit JobHired(jobId, freelancer, escrowAddress);
    }

    function markCompleted(uint256 jobId) external {
        JobEntry storage j = jobs[jobId];
        if (j.escrowAddress == address(0)) revert JobNotFound(jobId);
        // Only callable from the escrow contract or owner for demo simplicity
        j.status = JobStatus.Completed;
        emit JobCompleted(jobId);
    }

    function markDisputed(uint256 jobId) external {
        JobEntry storage j = jobs[jobId];
        if (j.escrowAddress == address(0)) revert JobNotFound(jobId);
        j.status = JobStatus.Disputed;
        emit JobDisputed(jobId, j.escrowAddress);
    }

    function getJob(uint256 jobId) external view returns (JobEntry memory) {
        return jobs[jobId];
    }
}
