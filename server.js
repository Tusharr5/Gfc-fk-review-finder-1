// server.js - Node.js Backend for FK Review Finder
const express = require('express');
const cors = require('cors');
const puppeteer = require('puppeteer');

const app = express();
const PORT = process.env.PORT || 3000;

// ✅ User agent pool - rotates each request
const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 11.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 13_4) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.4 Safari/605.1.15',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36 Edg/118.0.0.0',
];

function getRandomUA() {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

// Enable CORS
app.use(cors());
app.use(express.json());

let browser = null;

// Initialize browser on startup
async function initBrowser() {
  if (!browser) {
    browser = await puppeteer.launch({
      headless: true,
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || null,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu'
      ]
    });
    console.log('✅ Browser initialized');
  }
  return browser;
}

// API endpoint to check review page
app.get('/api/check-review', async (req, res) => {
  const { pid, index } = req.query;
  
  if (!pid || !index) {
    return res.json({ error: 'Missing parameters' });
  }

  const url = `https://www.flipkart.com/reviews/${pid}:${index}`;
  
  try {
    console.log(`\n=== Checking ${url} ===`);
    
    const browser = await initBrowser();
    const page = await browser.newPage();
    
    // ✅ Random user agent each request
    const ua = getRandomUA();
    console.log(`Using UA: ${ua}`);

    await page.setViewport({ width: 1920, height: 1080 });
    await page.setUserAgent(ua);
    
    await page.goto(url, { 
      waitUntil: 'networkidle2',
      timeout: 20000
    });

    await new Promise(resolve => setTimeout(resolve, 1500));
    
    // EXACT SAME LOGIC AS EXTENSION!
    const result = await page.evaluate(() => {
      const bodyText = document.body.innerText.toLowerCase();
      const htmlContent = document.body.innerHTML.toLowerCase();
      
      const hasErrorText = bodyText.includes("something's not right") || 
                          bodyText.includes("please try again") ||
                          bodyText.includes("page not found") ||
                          bodyText.includes("not found");
      
      const hasRetryButton = htmlContent.includes('retry') && 
                            bodyText.includes("something's not right");
      
      const hasReviewElements = htmlContent.includes('review') && 
                               (htmlContent.includes('rating') || 
                                htmlContent.includes('star') ||
                                htmlContent.includes('customer'));
      
      const isErrorPage = hasErrorText || hasRetryButton || !hasReviewElements;
      
      return {
        bodyTextLength: document.body.innerText.length,
        hasErrorText,
        hasRetryButton,
        hasReviewElements,
        isErrorPage
      };
    });
    
    const isValid = !result.isErrorPage;
    
    console.log(`Checks:`, result);
    console.log(`Result: ${isValid ? 'VALID ✅' : 'INVALID ❌'}`);
    
    await page.close();
    
    res.json({
      success: true,
      isValid: isValid,
      url: url,
      index: parseInt(index),
      debug: result
    });
    
  } catch (error) {
    console.error('Error checking review:', error.message);
    
    res.json({
      success: false,
      isValid: false,
      error: error.message,
      url: url,
      index: parseInt(index)
    });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
