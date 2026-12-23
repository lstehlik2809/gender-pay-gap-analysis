Illustration of gender pay-gap analysis in R based on Andrew Chamberlain's article "How to Analyze Your Gender Pay Gap: An Employer's Guide" (https://www.glassdoor.com/research/app/uploads/sites/2/2019/03/GD_Report_AnalyzingGenderPayGap_v2-2.pdf)

## Gender pay gap explorer

[Open the chart builder](https://lstehlik2809.github.io/gender-pay-gap-analysis/) · [Read the original article in Czech](https://blog-about-people-analytics.netlify.app/posts/2021-01-29-paygap/)

The opening view compares base pay distributions and representation within each job. A dot marks the median and each number counts employees in that group. These are unadjusted comparisons in [Glassdoor’s illustrative sample](https://www.kaggle.com/datasets/nilimajauhari/glassdoor-analyze-gender-pay-gap). See the notebook and article for the statistical analysis.

Drag a field into a mapping or use the menus. Select **Clear** to build a chart from scratch. Use the filters to restrict all panels, the data table and exports to the same employees. **Reset** returns to the article example.

- One row represents one of 1,000 employees. Base pay and bonus are separate USD amounts. Education, performance and seniority retain their original factor order.
- Violins use Gaussian kernel density estimates with a normal reference bandwidth, trimmed to each group's range. Box plots use linear sample quantiles and whiskers within 1.5 interquartile ranges. A single observed value is shown as a dot.
- Lines and areas summarize records at each distinct X value. Heatmaps count records. Histograms use equal-width bins. Shares divide each segment by the total in its category or bin.
- Export the chart as PNG, SVG or a PowerPoint slide containing the image. Save the selected rows as CSV, or download a ggplot2 script to continue in R. The script is a starting point, with styling and smoothing that can differ from the browser chart.

### Offline use

Keep the contents of `docs` together and open `docs/index.html` in a browser. No installation, network request or server is needed to explore the data. `docs/data.js` embeds the public `GenderPay_Data.csv` in this repository. Local copies of D3 and PptxGenJS (including JSZip) and their licenses are in `docs/vendor`.
