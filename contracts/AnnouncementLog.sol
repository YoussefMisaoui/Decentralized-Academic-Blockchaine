// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";

contract AnnouncementLog is AccessControl {
    bytes32 public constant PROFESSOR_ROLE = keccak256("PROFESSOR_ROLE");

    struct Announcement {
        bytes32  contentHash;
        string   category;
        string   targetGroup;
        uint256  timestamp;
        address  publisher;
    }

    Announcement[] public announcements;

    event AnnouncementPublished(
        uint256 indexed id,
        bytes32 indexed contentHash,
        string  category,
        string  targetGroup,
        address indexed publisher,
        uint256 timestamp
    );

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    function grantProfessor(address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _grantRole(PROFESSOR_ROLE, account);
    }

    function publish(
        bytes32 contentHash,
        string calldata category,
        string calldata targetGroup
    ) external onlyRole(PROFESSOR_ROLE) returns (uint256) {
        uint256 id = announcements.length;
        announcements.push(Announcement({
            contentHash : contentHash,
            category    : category,
            targetGroup : targetGroup,
            timestamp   : block.timestamp,
            publisher   : msg.sender
        }));
        emit AnnouncementPublished(id, contentHash, category, targetGroup, msg.sender, block.timestamp);
        return id;
    }

    function verify(uint256 id, bytes32 contentHash) external view returns (bool) {
        require(id < announcements.length, "Not found");
        return announcements[id].contentHash == contentHash;
    }

    function getAnnouncement(uint256 id) external view returns (Announcement memory) {
        require(id < announcements.length, "Not found");
        return announcements[id];
    }

    function totalAnnouncements() external view returns (uint256) {
        return announcements.length;
    }
}