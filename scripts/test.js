const hre = require("hardhat");

async function main() {

    console.log("Test starting...");

    const Student = await hre.ethers.getContractFactory("Student");
    const student = await Student.deploy();

    await student.deployed();

    console.log("Contract deployed at:", student.address);

    const tx = await student.addStudent("Youssef", 22);
    await tx.wait();

    const data = await student.getStudent();

    console.log("Nom:", data[0]);
    console.log("Age:", data[1]);
}

main();