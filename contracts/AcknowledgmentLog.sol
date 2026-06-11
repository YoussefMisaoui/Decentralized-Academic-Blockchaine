// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract AcknowledgmentLog {

    // announcementId => studentAddress => timestamp
    mapping(uint256 => mapping(address => uint256)) public acknowledgments;

    event Acknowledged(
        uint256 indexed announcementId,
        address indexed student,
        uint256 timestamp
    );

    function acknowledge(uint256 announcementId) external {
        require(acknowledgments[announcementId][msg.sender] == 0, "Already acknowledged");
        acknowledgments[announcementId][msg.sender] = block.timestamp;
        emit Acknowledged(announcementId, msg.sender, block.timestamp);
    }

    function hasAcknowledged(uint256 announcementId, address student) external view returns (bool) {
        return acknowledgments[announcementId][student] > 0;
    }
}