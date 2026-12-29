-- Grant sequence usage so students can INSERT tickets (ticket_number default calls nextval).
GRANT USAGE, SELECT ON SEQUENCE public.support_ticket_seq TO authenticated;
