// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";

contract DocumentRegistry is AccessControl {
    bytes32 public constant PROFESSOR_ROLE = keccak256("PROFESSOR_ROLE");

    struct Document {
        bytes32  fileHash;
        string   fileName;
        string   targetGroup;
        uint256  timestamp;
        address  uploader;
    }

    Document[] public documents;

    event DocumentRegistered(
        uint256 indexed id,
        bytes32 indexed fileHash,
        string  fileName,
        address indexed uploader
    );

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    function grantProfessor(address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _grantRole(PROFESSOR_ROLE, account);
    }

    function register(
        bytes32 fileHash,
        string calldata fileName,
        string calldata targetGroup
    ) external onlyRole(PROFESSOR_ROLE) returns (uint256) {
        uint256 id = documents.length;
        documents.push(Document({
            fileHash    : fileHash,
            fileName    : fileName,
            targetGroup : targetGroup,
            timestamp   : block.timestamp,
            uploader    : msg.sender
        }));
        emit DocumentRegistered(id, fileHash, fileName, msg.sender);
        return id;
    }

    function verifyDocument(uint256 id, bytes32 fileHash) external view returns (bool) {
        require(id < documents.length, "Not found");
        return documents[id].fileHash == fileHash;
    }
}