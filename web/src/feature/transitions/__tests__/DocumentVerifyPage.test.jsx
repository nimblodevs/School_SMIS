import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../../test/renderWithProviders.jsx";
import { DocumentVerifyPage } from "../DocumentVerifyPage.jsx";

const verifyMock = vi.fn();

vi.mock("../../../lib/transitionsApi.js", () => ({
  verifyTransitionDocument: (...args) => verifyMock(...args),
}));

describe("DocumentVerifyPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("automatically verifies QR query parameters and renders verified school & learner details", async () => {
    verifyMock.mockResolvedValueOnce({
      valid: true,
      status: "VERIFIED",
      message: "Verified authentic Graduation Certificate issued by this institution.",
      documentType: "graduation-certificate",
      documentTitle: "Graduation Certificate Template",
      documentCode: "CERT-GRAD-04",
      referenceNo: "CERT-AGA-2025-00001",
      verificationCode: "SMIS-A1B2C3D4",
      signatureVerified: true,
      issuedAt: "2025-11-28",
      school: {
        schoolName: "ACACIA GROVE ACADEMY",
        schoolCode: "AGA-001",
        county: "Nairobi",
      },
      student: {
        fullName: "Sanaa Naserian",
        admissionNo: "ADM-2024-0049",
        className: "Grade 9",
        curriculum: "CBC",
      },
      details: {
        academicYear: "2025",
        ceremonyDate: "2025-11-28",
        finalResultsRef: "KPSEA-2025-99401",
      },
    });

    renderWithProviders(<DocumentVerifyPage />, {
      route:
        "/verify-document?code=CERT-AGA-2025-00001&type=graduation-certificate&school=AGA-001&sig=valid-hmac",
    });

    expect(await screen.findByText("Document Verified")).toBeInTheDocument();
    expect(screen.getByText("Cryptographic QR Signature Verified")).toBeInTheDocument();
    expect(screen.getByText("ACACIA GROVE ACADEMY")).toBeInTheDocument();
    expect(screen.getByText("Sanaa Naserian")).toBeInTheDocument();
    expect(screen.getByText("SMIS-A1B2C3D4")).toBeInTheDocument();
    expect(verifyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        code: "CERT-AGA-2025-00001",
        type: "graduation-certificate",
        school: "AGA-001",
        sig: "valid-hmac",
      }),
    );
  });

  it("displays an INVALID signature warning when digital verification fails", async () => {
    verifyMock.mockResolvedValueOnce({
      valid: false,
      status: "INVALID",
      message:
        "Digital verification signature does not match this institutional record. Document details may have been tampered with.",
      documentType: "leaving-certificate",
      documentTitle: "School Leaving Certificate Template",
      documentCode: "FORM SMIS-LC-05",
      referenceNo: "LC-AGA-2025-00001",
      verificationCode: "SMIS-F00DFACE",
      signatureVerified: false,
      school: {
        schoolName: "ACACIA GROVE ACADEMY",
        schoolCode: "AGA-001",
      },
      student: {
        fullName: "Sanaa Naserian",
        admissionNo: "ADM-2024-0049",
      },
      details: {},
    });

    renderWithProviders(<DocumentVerifyPage />, {
      route:
        "/verify-document?code=LC-AGA-2025-00001&type=leaving-certificate&sig=bad-sig",
    });

    expect(
      await screen.findByText("Verification Integrity Failed"),
    ).toBeInTheDocument();
    expect(screen.getByText("Signature Mismatch")).toBeInTheDocument();
  });

  it("supports manual reference lookup via the verification form", async () => {
    verifyMock.mockResolvedValueOnce({
      valid: true,
      status: "VERIFIED",
      message: "Verified official Transfer-Out Letter issued upon completed exit clearance.",
      documentType: "transfer-out",
      documentTitle: "Transfer Out Letter Template",
      documentCode: "FORM SMIS-TO-02",
      referenceNo: "TR-AGA-2026-00004",
      verificationCode: "SMIS-88776655",
      signatureVerified: null,
      issuedAt: "2026-06-15",
      school: {
        schoolName: "ACACIA GROVE ACADEMY",
        schoolCode: "AGA-001",
      },
      student: {
        fullName: "Amina Mohamed",
        admissionNo: "ADM-2025-0088",
      },
      details: {
        destinationSchool: "St. Mary's Prep Eldoret",
        documentsReleased: true,
      },
    });

    const user = userEvent.setup();
    renderWithProviders(<DocumentVerifyPage />, { route: "/verify-document" });

    await user.type(
      screen.getByLabelText(/reference or verification code/i),
      "TR-AGA-2026-00004",
    );
    await user.click(screen.getByRole("button", { name: /^verify$/i }));

    expect(await screen.findByText("Document Verified")).toBeInTheDocument();
    expect(screen.getByText("Amina Mohamed")).toBeInTheDocument();
    expect(screen.getByText("St. Mary's Prep Eldoret")).toBeInTheDocument();
  });
});
