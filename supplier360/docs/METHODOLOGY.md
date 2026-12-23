# Methodology

Everything here is a **proposed research framework**. The numbers are starting points chosen for this project. They need validation with procurement experts and real data before they support decisions.

## 1. From records to a suggested rating

For each criterion the system reads the records of the contract inside the evaluation period and suggests a rating. The limits can be changed in Settings.

| Measure | 5 | 4 | 3 | 2 | 1 |
|---|---|---|---|---|---|
| Success rate, at least | 95% | 85% | 70% | 50% | lower |
| Defect or rejection rate, at most | 1% | 3% | 7% | 15% | higher |
| Average days late, at most | 0 | 3 | 7 | 21 | more |
| Variation in acceptance (standard deviation), at most | 2 | 5 | 10 | 20 | more |

| Dimension | Criterion | Weight in dimension | Evidence |
|---|---|---|---|
| Delivery | On-time delivery | 30 | Share of deliveries received on or before the due date. |
| Delivery | Delivery completeness | 20 | Quantity delivered compared with quantity ordered. |
| Delivery | Delivery reliability | 20 | Share of deliveries that were both on time and complete. |
| Delivery | Compliance with the agreed schedule | 15 | Contract milestones completed by their due date. |
| Delivery | Frequency and length of delays | 15 | How often deliveries were late and by how many days. |
| Quality | Quality of delivered goods | 20 | Share of the inspected quantity that was accepted. |
| Quality | Compliance with technical specifications | 20 | Share of inspections that met the specification. |
| Quality | Quality of services or completed works | 20 | Average rating in quality assessments. |
| Quality | Defect rate | 15 | Share of the inspected quantity with defects. |
| Quality | Rejection rate | 15 | Share of the inspected quantity that was rejected. |
| Quality | Consistency of quality | 10 | How much the acceptance rate varies between inspections. |
| Compliance | Compliance with contract terms | 20 | Contract-term checks, reduced for recorded breaches. |
| Compliance | Submission of required documentation | 15 | Documentation checks. |
| Compliance | Compliance with agreed specifications | 15 | Checks against the agreed scope and specifications. |
| Compliance | Fulfilment of contractual obligations | 20 | Obligations fulfilled by their due date. |
| Compliance | Responsiveness to corrective actions | 15 | Corrective actions closed by their due date. |
| Compliance | Compliance with legal and regulatory requirements | 15 | Checks of applicable legal requirements. |

Compliance checks count 100 (compliant), 50 (partly) or 0 (not compliant). Each minor breach takes 10 points, and each major breach 25, from the contract-terms figure.

The evaluator decides the rating. A written reason is required when it differs from the suggestion by 2 or more, when there are no records, or when a criterion does not apply. A criterion with records cannot be marked as not applicable.

## 2. Score

- Dimension score = weighted average rating of its rated criteria × 20
- Overall = 35% delivery + 35% quality + 30% compliance

Because the lowest rating is 1, the lowest possible score is 20, not 0.

**Example.** Delivery 80, quality 90, compliance 70: 0.35 × 80 + 0.35 × 90 + 0.30 × 70 = **80.5**, Very Good.

| Class | From |
|---|---|
| Excellent | 90 |
| Very Good | 80 |
| Good | 70 |
| Needs Improvement | 60 |
| Poor | 0 |

One *result* is the average of the approved evaluations of all evaluators for one contract and period. A supplier's score is the average of its results. Suppliers with fewer than 2 results are shown but not ranked. Comparisons use only periods the suppliers share, and warn when their categories differ.

## 3. Risk points (0 to 100)

Each factor rises in a straight line from zero to its maximum, over the last 12 months.

| Factor | Starts at | Full points at | Maximum |
|---|---|---|---|
| Late deliveries | 5% | 40% | 30 |
| Rejected quantity | 1% | 10% | 20 |
| Compliance checks not fully met | 5% | 40% | 15 |
| Unresolved breaches (major counts 2) | 0 | 3 | 15 |
| Fall in score since the last period | 2 points | 15 points | 10 |
| Overdue corrective actions | 0 | 2 | 10 |

Moderate from 25, high from 50. Suppliers with fewer than 3 deliveries are not rated.

## 4. Chance that the next delivery is late

This is the only prediction. It needs at least 5 past deliveries.

> probability = (weighted late deliveries + 4 × late rate of all suppliers) ÷ (sum of weights + 4)

The newest delivery has weight 1, and the weight halves every 6 deliveries. Suppliers with little history therefore stay close to the overall rate.

**How well does it work?** The Insights page replays history and predicts each delivery from earlier ones only. On the demo data its squared error is about 1% lower than simply using the overall late rate. That is a negligible gain, and demo data is invented, so it proves nothing about real suppliers. Repeat this check with real data before relying on the estimate.

## 5. Findings

Fixed rules on recorded facts: recurring late deliveries (3 or more and at least 25%), repeated failed inspections, repeated non-compliance, a score trend of 2 or more points per period, and moderate or high risk. Each shows its evidence and needs a human decision.

**Scoring consistency** compares evaluators with the records: an average gap of 0.5 or more over at least 15 ratings, identical ratings throughout, or evaluators 15 or more points apart. Only suggestions of 2, 3 and 4 are used, because a suggestion of 1 or 5 leaves room in one direction only. It is a reason to look, not proof of bias.

**AI-written summaries** are optional and off by default. With an API key, scores, risk factors and delivery counts are sent to an external service. Supplier names and contact details are not sent. The figures still leave Rwanda, so check Law No. 058/2021 and your institution's rules first.

## 6. Value for money

Cost, time, quality and compliance indicators are shown side by side and never combined. **A high supplier score does not prove value for money.** The system has no market prices, whole-life costs or information about need. Additional costs are only those someone documented, so a zero can mean *not recorded*.

## 7. Limitations to discuss in the research

- Some criteria overlap: on-time delivery and delivery reliability, or defects and rejections. One late delivery therefore lowers more than one rating.
- The weights are assumptions. Expert methods such as the Analytic Hierarchy Process could test them.
- Results depend on complete and honest records. Missing records can make a supplier look better or worse.
- Showing a suggested rating can anchor evaluators to it.
- Averages give every contract equal importance, whatever its value.
- Suppliers with a similar score are not necessarily different: no confidence intervals are shown.
- The links between scores and value for money are not established here. They are a question for the study.
