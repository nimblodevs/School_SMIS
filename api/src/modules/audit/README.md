# Audit logs

`GET /api/v1/audit-logs` lists audit events for the school selected by the authenticated `ADMIN` or `SUPER_ADMIN`.

The endpoint supports `action`, `search`, `from`, `to`, `page`, and `pageSize` query parameters. It returns event identifiers, actor names, action, entity type, record identifier, trace identifier, and timestamp. Network addresses, user agents, and metadata are not exposed by this read endpoint.

School administrators are restricted to their own school. Platform administrators must select a school with `x-school-id`; requests for other schools are rejected for non-platform users.
