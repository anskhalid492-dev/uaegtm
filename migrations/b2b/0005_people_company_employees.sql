-- People search by the company's exact headcount (C-71). The value is the company's own `employees`
-- as published (NULL = unknown, never estimated from the size band). No index: it is a residual
-- filter and a bounded sort, like the other ranges. Additive; existing rows are filled from the
-- company rows already in the index. Rollback: older code ignores the column.
ALTER TABLE search_people ADD COLUMN company_employees INTEGER;
UPDATE search_people SET company_employees = (SELECT c.employees FROM search_companies c WHERE c.company_id = search_people.company_id)
WHERE company_id IS NOT NULL;
