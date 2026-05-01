// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/proxy/Clones.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "./MilestoneEscrow.sol";

interface IMarketplaceRegistry {
    function registerEscrow(
        uint256 jobId,
        address escrowAddress,
        address client,
        address freelancer
    ) external;
}

/**
 * @title EscrowFactory
 * @notice Deploys minimal-proxy clones of MilestoneEscrow and registers them with MarketplaceRegistry.
 */
contract EscrowFactory is Ownable {
    using Clones for address;

    address public immutable escrowTemplate;
    address public registry;

    event EscrowCreated(
        uint256 indexed jobId,
        address indexed escrowAddress,
        address client,
        address freelancer
    );

    constructor(address _template) Ownable(msg.sender) {
        escrowTemplate = _template;
    }

    function setRegistry(address _registry) external onlyOwner {
        registry = _registry;
    }

    function createEscrow(
        uint256 jobId,
        address client,
        address freelancer,
        address arbitrator,
        address token,
        MilestoneEscrow.MilestoneInput[] calldata milestoneInputs
    ) external returns (address escrow) {
        escrow = escrowTemplate.clone();
        MilestoneEscrow(escrow).initialize(client, freelancer, arbitrator, token, milestoneInputs);

        if (registry != address(0)) {
            IMarketplaceRegistry(registry).registerEscrow(jobId, escrow, client, freelancer);
        }

        emit EscrowCreated(jobId, escrow, client, freelancer);
    }
}
