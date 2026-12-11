import './ecosystem.css';
import { ECOSYSTEM_SURFACES, VERIFICATION_RULES } from '../../lib/handshake-content';

export function EcosystemAndRulesSection() {
  return (
    <>
      <section className="rules-section" id="rules" aria-labelledby="rules-heading">
        <div className="section-intro">
          <div>
            <p className="section-label">02 · VERIFICATION ENGINE &amp; GUARDRAILS</p>
            <h2 id="rules-heading">deterministic rules. zero heuristics.</h2>
          </div>
          <p className="section-helper">
            every score, authority deduction, lookalike block, and token-2022 extension gate comes directly from
            explicit on-chain checks.
          </p>
        </div>

        <div className="kpis-strip">
          <div className="kpi-card">
            <span>SIGNAL STATES</span>
            <strong>5 fail-closed</strong>
            <small>Genuine, Caution, Unknown, LookalikeRisk, NotConfigured</small>
          </div>
          <div className="kpi-card">
            <span>AUTHORITY PENALTY</span>
            <strong>-30 pts each</strong>
            <small>Active Mint and active Freeze authorities deduct cleanly</small>
          </div>
          <div className="kpi-card">
            <span>TRANSFER INTEGRITY</span>
            <strong>Exact-byte</strong>
            <small>Compiled message byte verification + Token-2022 guards</small>
          </div>
          <div className="kpi-card">
            <span>AUTOMATED SUITE</span>
            <strong>81 + 8 tests</strong>
            <small>81 Vitest engine checks &amp; 8 smoke/E2E browser assertions</small>
          </div>
        </div>

        <div className="rules-table-wrap">
          <table className="rules-table" aria-label="Verification score and transfer rules">
            <thead>
              <tr>
                <th>SIGNAL RULE</th>
                <th className="hide-sm">EXACT CONDITION</th>
                <th>SCORE / STATE</th>
                <th className="hide-sm">EXECUTION GUARD ACTION</th>
              </tr>
            </thead>
            <tbody>
              {VERIFICATION_RULES.map((row) => (
                <tr key={row.signal}>
                  <td>
                    <div className="rule-title-cell">
                      <strong>{row.signal}</strong>
                      <span className={`rule-badge rule-${row.statusTag}`}>{row.statusTag}</span>
                    </div>
                  </td>
                  <td className="hide-sm">
                    <code>{row.condition}</code>
                  </td>
                  <td>
                    <strong>{row.impact}</strong>
                  </td>
                  <td className="hide-sm">{row.guardAction}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="surfaces-section" id="surfaces" aria-labelledby="surfaces-heading">
        <div className="section-intro">
          <div>
            <p className="section-label">03 · COINGECKO × SOLANA × SUPERTEAM</p>
            <h2 id="surfaces-heading">built for the superteam × coingecko track.</h2>
          </div>
          <p className="section-helper">
            powered directly by coingecko market endpoints, solana on-chain authority verification, and non-custodial
            wallet execution.
          </p>
        </div>

        <div className="surfaces-grid">
          {ECOSYSTEM_SURFACES.map((surface) => (
            <article key={surface.step} className="surface-card">
              <div className="surface-head">
                <span className="surface-step">{surface.step}</span>
                {surface.badge === 'coingecko-api' ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src="/brand/coingecko-dark.png" alt="CoinGecko" height={18} />
                ) : surface.badge === 'solana-rpc' ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src="/brand/solana-mark.png" alt="Solana" width={18} height={18} />
                ) : (
                  <span className="superteam-pill">Superteam Track</span>
                )}
              </div>
              <h3>{surface.title}</h3>
              <p className="surface-sub">{surface.subtitle}</p>
              <div className="surface-endpoints">
                {surface.endpoints.map((ep) => (
                  <code key={ep}>{ep}</code>
                ))}
              </div>
              <p className="surface-detail">{surface.detail}</p>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
