import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../test/renderWithProviders.jsx';
import { AddBranchForm } from '../AddBranchForm.jsx';

async function fillStepsToReview(user) {
  await user.type(screen.getByLabelText('Branch name'), 'Westlands Campus');
  await user.type(screen.getByLabelText('County'), 'Nairobi');
  await user.type(screen.getByLabelText('Sub County'), 'Westlands');
  await user.type(screen.getByLabelText('Ward'), 'Parklands');
  await user.type(screen.getByLabelText('Area'), 'Westlands');
  await user.type(screen.getByLabelText('Nearest landmark'), 'Sarit Centre');
  await user.type(screen.getByLabelText('Latitude'), '-1.2647');
  await user.type(screen.getByLabelText('Longitude'), '36.8019');
  await user.click(screen.getByRole('button', { name: /continue to administrator/i }));

  await waitFor(() => {
    expect(screen.getByLabelText('Branch admin name')).toBeInTheDocument();
  });

  await user.type(screen.getByLabelText('Branch admin name'), 'Beatrice Mutiso');
  await user.selectOptions(screen.getByLabelText('Branch admin role'), 'PRINCIPAL');
  await user.type(
    screen.getByLabelText('Branch admin email'),
    'beatrice.mutiso@acaciagrove.ac.ke',
  );
  await user.type(screen.getByLabelText('Branch admin mobile'), '+254712345002');
  await user.click(screen.getByRole('button', { name: /continue to documents/i }));

  await waitFor(() => {
    expect(screen.getByText('Westlands Campus')).toBeInTheDocument();
  });
}

describe('AddBranchForm', () => {
  it('validates each step, supports document upload/removal, and submits branch data', async () => {
    const user = userEvent.setup({ applyAccept: false });
    const onAdd = vi.fn().mockResolvedValue(true);
    const onCancel = vi.fn();

    renderWithProviders(
      <AddBranchForm
        schoolName="Acacia Grove Academy"
        onAdd={onAdd}
        onCancel={onCancel}
      />,
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Acacia Grove Academy')).toBeInTheDocument();

    // Step 1 validation blocks advancing with empty fields
    await user.click(screen.getByRole('button', { name: /continue to administrator/i }));
    await waitFor(() => {
      expect(screen.getByText('Branch name is required')).toBeInTheDocument();
    });

    await fillStepsToReview(user);
    expect(screen.getByText(/Beatrice Mutiso · Principal/i)).toBeInTheDocument();
    expect(screen.getByText('0/2 required')).toBeInTheDocument();

    // Submitting without required documents displays per-field errors
    await user.click(screen.getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(
        screen.getByText('Upload the branch registration certificate.'),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Upload the fire safety certificate.'),
      ).toBeInTheDocument();
    });
    expect(onAdd).not.toHaveBeenCalled();

    // Reject unsupported file type
    const invalidFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    const regInput = document.getElementById('branch-document-registrationCertificate');
    await user.upload(regInput, invalidFile);
    expect(screen.getByText('Use a PDF, PNG, or JPG file.')).toBeInTheDocument();

    // Upload required PDFs
    const regPdf = new File(['%PDF-1.4'], 'registration.pdf', {
      type: 'application/pdf',
    });
    const firePdf = new File(['%PDF-1.4'], 'fire-safety.pdf', {
      type: 'application/pdf',
    });
    const fireInput = document.getElementById('branch-document-fireSafetyCertificate');

    await user.upload(regInput, regPdf);
    await user.upload(fireInput, firePdf);

    expect(screen.getByText('2/2 required')).toBeInTheDocument();
    expect(screen.getByText(/registration\.pdf/i)).toBeInTheDocument();

    // Test remove button on an optional document
    const healthPdf = new File(['%PDF-1.4'], 'health.pdf', {
      type: 'application/pdf',
    });
    const healthInput = document.getElementById('branch-document-publicHealthCertificate');
    await user.upload(healthInput, healthPdf);
    expect(screen.getByText(/health\.pdf/i)).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: /remove public health certificate/i }),
    );
    expect(screen.queryByText(/health\.pdf/i)).not.toBeInTheDocument();

    // Submit valid branch
    await user.click(screen.getByRole('button', { name: /^save$/i }));

    await waitFor(() => {
      expect(onAdd).toHaveBeenCalledTimes(1);
    });
    expect(onAdd.mock.calls[0][0]).toMatchObject({
      name: 'Westlands Campus',
      county: 'Nairobi',
      branchAdminName: 'Beatrice Mutiso',
      branchAdminTitle: 'PRINCIPAL',
    });
    expect(onAdd.mock.calls[0][1].registrationCertificate).toBe(regPdf);
    expect(onAdd.mock.calls[0][1].fireSafetyCertificate).toBe(firePdf);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('shows a loading spinner and disables Save while processing to prevent duplicate submissions', async () => {
    const user = userEvent.setup({ applyAccept: false });
    let resolveAdd;
    const onAdd = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveAdd = resolve;
        }),
    );
    const onCancel = vi.fn();

    renderWithProviders(
      <AddBranchForm
        schoolName="Acacia Grove Academy"
        onAdd={onAdd}
        onCancel={onCancel}
      />,
    );

    await fillStepsToReview(user);

    const regPdf = new File(['%PDF-1.4'], 'registration.pdf', {
      type: 'application/pdf',
    });
    const firePdf = new File(['%PDF-1.4'], 'fire-safety.pdf', {
      type: 'application/pdf',
    });
    await user.upload(
      document.getElementById('branch-document-registrationCertificate'),
      regPdf,
    );
    await user.upload(
      document.getElementById('branch-document-fireSafetyCertificate'),
      firePdf,
    );

    const saveButton = screen.getByRole('button', { name: /^save$/i });
    await user.click(saveButton);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /saving/i })).toBeDisabled();
    });
    expect(screen.getByTestId('add-branch-spinner')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /saving/i })).toHaveAttribute(
      'aria-busy',
      'true',
    );
    expect(screen.getByRole('button', { name: /back/i })).toBeDisabled();

    // Additional clicks or Escape while processing must not submit again or dismiss
    await user.click(screen.getByRole('button', { name: /saving/i }));
    await user.keyboard('{Escape}');
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();

    // If API fails (returns false), Save re-enables for retry
    resolveAdd(false);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^save$/i })).toBeEnabled();
    });
    expect(screen.queryByTestId('add-branch-spinner')).not.toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('closes on Escape key when not submitting', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();

    renderWithProviders(
      <AddBranchForm
        schoolName="Acacia Grove Academy"
        onAdd={vi.fn()}
        onCancel={onCancel}
      />,
    );

    await user.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
