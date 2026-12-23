Illustration of gender pay-gap analysis in R based on Andrew Chamberlain's article "How to Analyze Your Gender Pay Gap: An Employer's Guide" (https://www.glassdoor.com/research/app/uploads/sites/2/2019/03/GD_Report_AnalyzingGenderPayGap_v2-2.pdf)

## Gender pay gap explorer

[Open the chart builder](https://lstehlik2809.github.io/gender-pay-gap-analysis/) · [Read the original article in Czech](https://blog-about-people-analytics.netlify.app/posts/2021-01-29-paygap/)

The opening view compares base pay distributions and representation within each job. A dot marks the median and the bars show employee counts on a common scale. Each bar also has an exact count. These are unadjusted comparisons in [Glassdoor’s illustrative sample](https://www.kaggle.com/datasets/nilimajauhari/glassdoor-analyze-gender-pay-gap). See the notebook and article for the statistical analysis.

Drag a field into a mapping or use the menus. Select **Clear** to build a chart from scratch. Use the filters to restrict all panels, the data table and exports to the same employees. **Reset** returns to the article example.

- One row represents one of 1,000 employees. Base pay and bonus are separate USD amounts. Education, performance and seniority retain their original factor order.
- Violins use Gaussian kernel density estimates with a normal reference bandwidth, trimmed to each group's range. Box plots use linear sample quantiles and whiskers within 1.5 interquartile ranges. A single observed value is shown as a dot.
- Lines and areas summarize records at each distinct X value. Heatmaps count records. Histograms use equal-width bins. Shares divide each segment by the total in its category or bin.
- Export the chart as PNG, SVG or a PowerPoint slide containing the image. Save the selected rows as CSV, or download a ggplot2 script to continue in R. The script is a starting point, with styling and smoothing that can differ from the browser chart.

### Scatter plots and linear regression

Choose **Age** for X and **Base pay** for Y, then check **Linear regression**. Set **Fill** to Gender and **Facet** to Department to compare separate fits within each department. Clear Fill for one fit per panel. The plotted points and all statistics use the same filtered rows. Size is visual only.

Each row below a panel gives n, Pearson’s r, the unstandardized slope b (Y units per unit of X) and its equal-tailed 95% Bayesian credible interval. The summary CSV also includes the intercept. The R export reproduces the estimates. Flipping coordinates changes the display only.

Each nonempty combination of panel, fill, outline and group gets a separate Gaussian linear model with intercept and constant residual variance. There is no pooling or adjustment across groups. Under the [reference prior](https://www2.stat.duke.edu/courses/Fall02/sta290/Lectures/regression.pdf) flat in the intercept, slope and log variance, the marginal slope posterior is Student t centered on the least-squares slope with n − 2 degrees of freedom and scale √(SSE / ((n − 2) Sxx)). Here SSE is residual sum of squares and Sxx is the sum of squared deviations of X from its group mean. These intervals describe slopes, not individual outcomes or between-group differences.

A constant X prevents a unique fit. Pearson’s r needs variation in both fields. With fewer than three observations or zero residual variance the app reports descriptive estimates where defined and omits the interval.

### Offline use

Keep the contents of `docs` together and open `docs/index.html` in a browser. No installation, network request or server is needed to explore the data. `docs/data.js` embeds the public `GenderPay_Data.csv` in this repository. Local copies of D3 and PptxGenJS (including JSZip) and their licenses are in `docs/vendor`.
