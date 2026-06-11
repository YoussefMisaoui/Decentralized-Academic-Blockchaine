// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";

contract RoleManager is AccessControl {
    bytes32 public constant PROFESSOR_ROLE = keccak256("PROFESSOR_ROLE");
    bytes32 public constant STUDENT_ROLE   = keccak256("STUDENT_ROLE");

    // adresse => groupe (ex: "MF1", "MF2", "all")
    mapping(address => string) private _groups;

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    function assignProfessor(address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _grantRole(PROFESSOR_ROLE, account);
    }

    function assignStudent(address account, string calldata group) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _grantRole(STUDENT_ROLE, account);
        _groups[account] = group;
    }

    function getGroup(address account) external view returns (string memory) {
        return _groups[account];
    }
}