/** RESEARCH — the featured Supplier360 project. */
import dashboard from '../assets/images/supplier360-dashboard.webp';
import scorecard from '../assets/images/supplier360-scorecard.webp';
import risk from '../assets/images/supplier360-risk.webp';

export const research = {
  name: 'Supplier360 Rwanda',
  title:
    'Development of an Intelligent Supplier Performance Evaluation System for Enhancing Value for Money in Public Procurement in Rwanda',
  paragraphs: [
    'After a contract is awarded, how do you know whether the supplier really performed? My research looks at judging that from records: when goods arrived, what inspections found and whether the contract was respected.',
    'Supplier360 is the web application I am developing to test the idea. It suggests a rating from the records, a person makes the decision, and every step stays traceable.',
  ],
  views: [
    { label: 'Dashboard', image: dashboard, alt: 'Supplier360 dashboard with the average supplier score, contract figures and a performance trend' },
    { label: 'Supplier scorecard', image: scorecard, alt: 'Scorecard of an invented supplier with delivery, quality and compliance scores over five periods' },
    { label: 'Risk review', image: risk, alt: 'List of invented suppliers with risk level, main risk factor and chance of a late delivery' },
  ],
  caption: 'Screens show invented demo data, not real suppliers.',
  status:
    'Working prototype, specified by me and built with the help of an AI coding assistant. The scoring framework is my own proposal: it is not an official government method and has not yet been validated with real procurement data.',
  code: 'https://github.com/AliAhmedMalik/My-portfolio/tree/main/supplier360',

  // the same formula as the application: rating x 20 x weight
  dimensions: [
    { id: 'delivery', label: 'Delivery', question: 'Did it arrive on time and in full?', weight: 35, start: 3 },
    { id: 'quality', label: 'Quality', question: 'Did it pass inspection?', weight: 35, start: 5 },
    { id: 'compliance', label: 'Compliance', question: 'Was the contract respected?', weight: 30, start: 4 },
  ],
  bands: [
    { from: 90, label: 'Excellent' },
    { from: 80, label: 'Very good' },
    { from: 70, label: 'Good' },
    { from: 60, label: 'Needs improvement' },
    { from: 0, label: 'Poor' },
  ],
};
