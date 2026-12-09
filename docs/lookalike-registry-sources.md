# Lookalike registry sources

Handshake's default registry contains one exact impersonation pair, not a heuristic list:

- Canonical NOAF mint: `noafKhcTKGZdBFsbWNp77Wtvr9LKkJnJddBmuurH7MT`
- Reported impersonating N0AF mint: `GGfrNQzSjS7uEE3Px7CxCi73jSNobtD1fkrAZ62oWEZr`

The pair is drawn from the Chainabuse Solana scam-report listing, which describes the original NOAF token and the relaunch branded N0AF with a different mint. Exact registry membership is the only identity trigger in code. Name, symbol, address prefix, dust, first-seen timing, and payment history are not sufficient on their own.

Source: [Chainabuse Solana Scam Reports](https://chainabuse.com/en/chain/SOL)

A broader poisoned-address detector should be added only after a bounded transaction-history provider is wired to parse transfer direction, sender, timestamp, and dust amount with provenance. Until then, those fields must remain unavailable rather than fabricated.
