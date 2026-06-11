import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("AcademicModule", (m) => {
  const roleManager       = m.contract("RoleManager");
  const announcementLog   = m.contract("AnnouncementLog");
  const documentRegistry  = m.contract("DocumentRegistry");
  const acknowledgmentLog = m.contract("AcknowledgmentLog");

  return {
    roleManager,
    announcementLog,
    documentRegistry,
    acknowledgmentLog,
  };
});