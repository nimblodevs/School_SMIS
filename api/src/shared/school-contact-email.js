const uniqueConstraints = new Set([
  "school_contact_emails_unique",
  "schools_school_email_normalized_unique",
  "school_branches_admin_email_normalized_unique",
]);

export function unwrapDatabaseError(error) {
  return error?.cause?.code ? error.cause : error;
}

export function isSchoolContactEmailConflict(error) {
  const databaseError = unwrapDatabaseError(error);
  return (
    databaseError?.code === "23505" &&
    uniqueConstraints.has(databaseError.constraint)
  );
}
