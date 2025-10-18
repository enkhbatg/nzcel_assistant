// Webhook URL - Update this with your n8n webhook URL
const WEBHOOK_URL = "http://localhost:5678/webhook-test/check-essay";

// Text position mapping system
class TextMapper {
  constructor(text) {
    this.text = text;
    this.words = [];
    this.sentences = [];
    this.paragraphs = [];
    this.buildMaps();
  }

  buildMaps() {
    // Build word map
    const wordRegex = /\b\w+\b/g;
    let match;
    while ((match = wordRegex.exec(this.text)) !== null) {
      this.words.push({
        index: this.words.length,
        text: match[0],
        start: match.index,
        end: match.index + match[0].length
      });
    }

    // Build sentence map (splits on . ! ?)
    const sentenceRegex = /[^.!?]*[.!?]+/g;
    let sentenceIndex = 0;
    while ((match = sentenceRegex.exec(this.text)) !== null) {
      this.sentences.push({
        index: sentenceIndex,
        text: match[0].trim(),
        start: match.index,
        end: match.index + match[0].length
      });
      sentenceIndex++;
    }

    // Build paragraph map (splits on double newline)
    const paragraphs = this.text.split('\n\n');
    let paraIndex = 0;
    let currentPos = 0;
    paragraphs.forEach((para) => {
      if (para.trim()) {
        const start = this.text.indexOf(para, currentPos);
        this.paragraphs.push({
          index: paraIndex,
          text: para.trim(),
          start: start,
          end: start + para.length
        });
        currentPos = start + para.length;
        paraIndex++;
      }
    });
  }

  // Find position by location string like "word24", "sentence1", "paragraph2"
  findPosition(location) {
    if (!location) return null;

    if (location.startsWith('word')) {
      const wordIndex = parseInt(location.replace('word', ''));
      const word = this.words[wordIndex];
      return word ? { start: word.start, end: word.end, text: word.text } : null;
    }

    if (location.startsWith('sentence')) {
      const sentIndex = parseInt(location.replace('sentence', ''));
      const sent = this.sentences[sentIndex];
      return sent ? { start: sent.start, end: sent.end, text: sent.text } : null;
    }

    if (location.startsWith('paragraph')) {
      const paraIndex = parseInt(location.replace('paragraph', ''));
      const para = this.paragraphs[paraIndex];
      return para ? { start: para.start, end: para.end, text: para.text } : null;
    }

    return null;
  }

  // Find word by exact text
  findWordByText(text, startAfter = 0) {
    const word = this.words.find(w => w.text.toLowerCase() === text.toLowerCase() && w.start >= startAfter);
    return word ? { start: word.start, end: word.end, text: word.text } : null;
  }
}

let currentErrors = [];
let textMapper = null;

async function checkEssay() {
  const essay = document.getElementById('essay').value;
  const checkBtn = document.getElementById('check-btn');
  const loading = document.getElementById('loading');
  const results = document.getElementById('results');
  const correctedLoading = document.getElementById('corrected-loading');
  const correctedResults = document.getElementById('corrected-results');
  const clearBtn = document.getElementById('clear-btn');
  const statusDiv = document.getElementById('connection-status');
  
  // Clear previous status and results
  statusDiv.innerHTML = '';
  results.style.display = 'none';
  correctedResults.style.display = 'none';
  clearBtn.style.display = 'none';
  document.getElementById('highlights').innerHTML = '';
  
  // Validate inputs
  if (!essay.trim()) {
    statusDiv.innerHTML = '<div class="error-message">Please enter an essay to check.</div>';
    return;
  }
  
  // Initialize text mapper for this essay
  textMapper = new TextMapper(essay);
  
  checkBtn.disabled = true;
  checkBtn.textContent = 'Checking...';
  loading.style.display = 'block';
  correctedLoading.style.display = 'block';
  
  try {
    const analysisResult = await getAnalysisFromWebhook(essay);
    
    // Map errors to actual positions
    const mappedErrors = mapErrorsToPositions(analysisResult.errors, essay);
    
    statusDiv.innerHTML = '<div class="success-message">✓ Essay analyzed successfully!</div>';
    
    // Display results with mapped errors
    displayResults({
      ...analysisResult,
      errors: mappedErrors
    });
    
  } catch (error) {
    console.error('Error checking essay:', error);
    statusDiv.innerHTML = `<div class="error-message">Analysis failed: ${error.message}</div>`;
    loading.style.display = 'none';
    correctedLoading.style.display = 'none';
  } finally {
    checkBtn.disabled = false;
    checkBtn.textContent = 'Check Essay';
  }
}

// Send essay to n8n webhook and get AI analysis
async function getAnalysisFromWebhook(essay) {
  try {
    console.log('========== WEBHOOK REQUEST ==========');
    console.log('URL:', WEBHOOK_URL);
    console.log('Essay length:', essay.length);
    
    const payload = {
      essay: essay
    };
    
    const response = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      mode: 'cors',
      credentials: 'omit'
    });

    console.log('Response status:', response.status, response.statusText);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Error response body:', errorText);
      throw new Error(`Webhook error: ${response.status} ${response.statusText}`);
    }

    const analysisResult = await response.json();
    console.log('Received from n8n (raw):', analysisResult);

    // Handle if response is wrapped in array (n8n sometimes does this)
    let result = analysisResult;
    if (Array.isArray(analysisResult) && analysisResult.length > 0) {
      result = analysisResult[0];
    }
    
    // If result has an 'output' field that's a string, parse it
    if (result.output && typeof result.output === 'string') {
      console.log('Parsing output string from n8n...');
      result = JSON.parse(result.output);
    }
    
    console.log('Parsed result:', result);
    console.log('=====================================');

    // Extract errors and ensure they have position data
    let errors = result.errors || [];
    
    console.log('Mapping', errors.length, 'errors to positions...');
    
    // If errors have location field, use TextMapper to find positions
    const essayForMapping = essay;
    errors = errors.map((err, idx) => {
      let startPos = err.startPos;
      let endPos = err.endPos;
      
      // First priority: try to find by exact error text (most reliable)
      if (!startPos && err.text) {
        // Find ALL occurrences of this word
        const regex = new RegExp(`\\b${err.text.replace(/[.*+?^${}()|[\]\\]/g, '\\    // If errors have location field, use TextMapper to find positions
    errors = errors.map((err, idx) => {
      let startPos = err.startPos;
      let endPos = err.endPos;
      
      // First priority: try to find by exact error text (most reliable)
      if (!startPos && err.text) {
        // Find ALL occurrences of this word
        const regex = new RegExp(`\\b${err.text}\\b`, 'gi');
        let match;
        let occurrences = [];
        while ((match = regex.exec(essayText)) !== null) {
          occurrences.push({ start: match.index, end: match.index + match[0].length, text: match[0] });
        }
        
        if (occurrences.length > 0) {
          // If multiple occurrences, use the first one (can be improved)
          const pos = occurrences[0];
          startPos = pos.start;
          endPos = pos.end;
          console.log(`Error ${idx}: Found "${err.text}" by exact match at startPos=${startPos}, endPos=${endPos} (${occurrences.length} occurrences)`);
        }
      }
      
      // Second priority: try location field if it's a word number like "word4"
      if (!startPos && err.location && err.location.startsWith('word')) {
        const pos = textMapper.findPosition(err.location);
        if (pos) {
          startPos = pos.start;
          endPos = pos.end;
          console.log(`Error ${idx}: location=${err.location} → startPos=${startPos}, endPos=${endPos}`);
        }
      }
      
      if (!startPos) {
        console.warn(`Error ${idx}: Could not find position - location="${err.location}", text="${err.text}"`);
      }
      
      return {
        ...err,
        startPos: startPos,
        endPos: endPos
      };
    });')}\\b`, 'gi');
        let match;
        let occurrences = [];
        while ((match = regex.exec(essayForMapping)) !== null) {
          occurrences.push({ start: match.index, end: match.index + match[0].length, text: match[0] });
        }
        
        if (occurrences.length > 0) {
          // If multiple occurrences, use the first one
          const pos = occurrences[0];
          startPos = pos.start;
          endPos = pos.end;
          console.log(`Error ${idx}: Found "${err.text}" by exact match at startPos=${startPos}, endPos=${endPos} (${occurrences.length} occurrences)`);
        }
      }
      
      // Second priority: try location field if it's a word number like "word4"
      if (!startPos && err.location && err.location.startsWith('word')) {
        const pos = textMapper.findPosition(err.location);
        if (pos) {
          startPos = pos.start;
          endPos = pos.end;
          console.log(`Error ${idx}: location=${err.location} → startPos=${startPos}, endPos=${endPos}`);
        }
      }
      
      if (!startPos) {
        console.warn(`Error ${idx}: Could not find position - location="${err.location}", text="${err.text}"`);
      }
      
      return {
        ...err,
        startPos: startPos,
        endPos: endPos
      };
    });

    return {
      score: result.overall_score || 0,
      wordCount: countWords(essay),
      readability: result.overall_score || 0,
      correctedEssay: result.corrected_text || essay,
      errors: errors
    };

  } catch (error) {
    console.error('Webhook error:', error);
    console.log('Failed to fetch from n8n. Make sure:');
    console.log('1. n8n is running on', WEBHOOK_URL);
    console.log('2. The webhook is active');
    console.log('3. CORS is enabled on the webhook');
    console.log('\nFalling back to TEST MODE...');
    
    // Fallback to test mode
    return getMockAnalysisForTesting(essay);
  }
}

// Test mode with mock data to show highlighting works
function getMockAnalysisForTesting(essay) {
  console.log('Using TEST MODE with mock errors');
  
  // Find actual words in the essay and create errors for them
  const words = essay.match(/\b\w+\b/g) || [];
  
  const mockErrors = [];
  
  // Add some test errors on real words found in essay
  if (words.length > 5) {
    mockErrors.push({
      type: 'spelling',
      originalText: words[5],
      suggestion: 'correct_spelling',
      explanation: 'Spelling error',
      location: 'word5'
    });
  }
  
  if (words.length > 10) {
    mockErrors.push({
      type: 'grammar',
      originalText: words[10],
      suggestion: 'fix_grammar',
      explanation: 'Grammar error',
      location: 'word10'
    });
  }
  
  if (words.length > 15) {
    mockErrors.push({
      type: 'tense',
      originalText: words[15],
      suggestion: 'correct_tense',
      explanation: 'Verb tense error',
      location: 'word15'
    });
  }
  
  return {
    score: 65,
    wordCount: countWords(essay),
    readability: 65,
    correctedEssay: essay,
    errors: mockErrors
  };
}

// Map AI errors to actual text positions using location info
function mapErrorsToPositions(errors, essay) {
  return errors.map((error, index) => {
    let position = null;

    // First, try to find by location string (word24, sentence1, etc.)
    if (error.location) {
      position = textMapper.findPosition(error.location);
    }

    // Fallback: try to find by exact error text
    if (!position && error.text) {
      position = textMapper.findWordByText(error.text);
    }

    // If still not found, use approximate position
    if (!position) {
      const posStep = Math.floor(essay.length / (errors.length + 1));
      const startPos = (index + 1) * posStep;
      position = { start: startPos, end: Math.min(startPos + 5, essay.length), text: error.text || 'error' };
    }

    return {
      type: error.type || 'grammar',
      location: error.location,
      originalText: error.text,
      suggestion: error.suggestion || 'No suggestion',
      explanation: error.explanation || 'Review this error',
      startPos: position.start,
      endPos: position.end,
      error: error.explanation || `Should be: "${error.suggestion}"`
    };
  });
}

function countWords(text) {
  return text.split(/\s+/).filter(word => word.length > 0).length;
}

// ========== DISPLAY FUNCTIONS ==========

function displayResults(data) {
  console.log('Displaying results:', data);
  
  // Update statistics
  document.getElementById('score-value').textContent = (data.score || 0) + '%';
  document.getElementById('word-count').textContent = data.wordCount || 0;
  document.getElementById('error-count').textContent = (data.errors || []).length;
  document.getElementById('readability').textContent = (data.readability || 0) + '%';
  
  // Update score circle with dynamic color
  const scoreCircle = document.querySelector('.score-circle');
  const score = data.score || 0;
  let scoreColor = '#ff5252';
  if (score >= 80) scoreColor = '#2ed573';
  else if (score >= 60) scoreColor = '#ffb142';
  
  scoreCircle.style.background = `conic-gradient(${scoreColor} 0% ${score}%, #eee ${score}% 100%)`;
  
  // Store current errors
  currentErrors = data.errors || [];
  
  // Display highlights directly in the essay textarea
  displayHighlights(data);
  
  // Display errors
  displayErrors(currentErrors);
  
  // Display corrected essay
  displayCorrectedEssay(data);
  
  // Show results and clear button
  document.getElementById('results').style.display = 'block';
  document.getElementById('corrected-results').style.display = 'block';
  document.getElementById('clear-btn').style.display = 'inline-block';
  
  // Hide loading
  document.getElementById('loading').style.display = 'none';
  document.getElementById('corrected-loading').style.display = 'none';
}

function displayHighlights(data) {
  const essayText = document.getElementById('essay').value;
  const highlightsDiv = document.getElementById('highlights');
  const errors = data.errors || [];
  
  console.log('Creating highlights for', errors.length, 'errors');
  console.log('Essay text length:', essayText.length);
  
  if (!errors || errors.length === 0) {
    highlightsDiv.innerHTML = essayText;
    return;
  }
  
  // Sort errors by position to process them in order
  const sortedErrors = [...errors].sort((a, b) => (a.startPos || 0) - (b.startPos || 0));
  
  let highlightedHTML = '';
  let lastIndex = 0;
  let highlightCounter = 0;
  
  sortedErrors.forEach((error, index) => {
    const startPos = error.startPos || 0;
    const endPos = error.endPos || 0;
    
    // Only create highlight if we have valid positions
    if (startPos !== undefined && endPos !== undefined && startPos < essayText.length) {
      console.log(`Error ${index}: type=${error.type}, startPos=${startPos}, endPos=${endPos}, text="${error.text}"`);
      
      // Add text before the error
      highlightedHTML += essayText.substring(lastIndex, startPos);
      
      // Add the highlighted error with color based on type
      const highlightClass = `${(error.type || 'grammar').toLowerCase()}-highlight`;
      const errorText = essayText.substring(startPos, Math.min(endPos, essayText.length));
      
      if (errorText) {
        // Store the original error index in data attribute
        highlightedHTML += `<span class="${highlightClass}" data-error-index="${index}" title="${error.suggestion}">${errorText}</span>`;
        highlightCounter++;
      }
      
      lastIndex = endPos;
    } else {
      console.warn(`Error ${index}: Invalid position - startPos=${startPos}, endPos=${endPos}`);
    }
  });
  
  // Add remaining text after the last error
  highlightedHTML += essayText.substring(lastIndex);
  
  highlightsDiv.innerHTML = highlightedHTML;
  
  console.log('Highlights HTML created, total spans:', highlightCounter);
  
  // Add click handlers to highlighted errors
  document.querySelectorAll('[class$="-highlight"]').forEach(span => {
    span.addEventListener('click', function(e) {
      e.stopPropagation();
      const errorIndex = parseInt(this.getAttribute('data-error-index'));
      console.log('Clicked highlight for error index:', errorIndex);
      scrollToError(errorIndex);
    });
  });
}

function displayErrors(errors) {
  const errorsDiv = document.getElementById('errors');
  
  console.log('Displaying', errors.length, 'errors in list');
  
  if (errors.length === 0) {
    errorsDiv.innerHTML = '<div class="no-errors">No errors found! Great job!</div>';
    return;
  }
  
  errorsDiv.innerHTML = '';
  
  errors.forEach((error, index) => {
    const errorItem = document.createElement('div');
    errorItem.className = 'error-item';
    errorItem.id = `error-${index}`;
    errorItem.setAttribute('data-error-index', index);
    
    const typeClass = (error.type || 'grammar').toLowerCase();
    
    errorItem.innerHTML = `
      <span class="error-type ${typeClass}">${(error.type || 'GRAMMAR').toUpperCase()}</span>
      <div class="error-location">Location: ${error.location || 'Unknown'}</div>
      <div><strong>Issue:</strong> ${error.error || 'Unknown error'}</div>
      <div class="error-suggestion"><strong>Suggestion:</strong> ${error.suggestion || 'No suggestion available'}</div>
    `;
    
    errorItem.addEventListener('click', function() {
      highlightErrorInEssay(index);
    });
    
    errorsDiv.appendChild(errorItem);
  });
}

function displayCorrectedEssay(data) {
  const correctedTextDiv = document.getElementById('corrected-text');
  const correctedEssay = data.correctedEssay || document.getElementById('essay').value;
  
  correctedTextDiv.innerHTML = correctedEssay.replace(/\n/g, '<br>');
}

function scrollToError(errorIndex) {
  // Remove all previous emphases
  document.querySelectorAll('[class$="-highlight"]').forEach(span => {
    span.style.transform = 'scale(1)';
    span.style.boxShadow = 'none';
    span.style.transition = 'all 0.3s ease';
  });
  
  const errorElement = document.getElementById(`error-${errorIndex}`);
  if (errorElement) {
    errorElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
    
    // Add temporary highlight to error item
    errorElement.style.backgroundColor = '#fff9c4';
    setTimeout(() => {
      errorElement.style.backgroundColor = '';
    }, 2000);
  }
  
  // Find and emphasize the corresponding highlight in the essay
  const errorSpans = document.querySelectorAll('[class$="-highlight"]');
  if (errorSpans[errorIndex]) {
    errorSpans[errorIndex].style.transform = 'scale(1.15)';
    errorSpans[errorIndex].style.boxShadow = '0 0 12px rgba(0,0,0,0.5), inset 0 0 0 2px rgba(255,255,255,0.8)';
    errorSpans[errorIndex].style.transition = 'all 0.3s ease';
    
    // Scroll the highlighted word into view
    errorSpans[errorIndex].scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function highlightErrorInEssay(errorIndex) {
  // Remove all previous emphases
  document.querySelectorAll('[class$="-highlight"]').forEach(span => {
    span.style.transform = 'scale(1)';
    span.style.boxShadow = 'none';
  });
  
  // Emphasize the clicked error
  const errorSpans = document.querySelectorAll('[class$="-highlight"]');
  
  if (errorSpans[errorIndex]) {
    // Scroll to the error in the highlights div
    errorSpans[errorIndex].scrollIntoView({ behavior: 'smooth', block: 'center' });
    
    // Add emphasis effects
    errorSpans[errorIndex].style.transform = 'scale(1.15)';
    errorSpans[errorIndex].style.boxShadow = '0 0 12px rgba(0,0,0,0.5), inset 0 0 0 2px rgba(255,255,255,0.8)';
    errorSpans[errorIndex].style.transition = 'all 0.3s ease';
  }
}

function clearHighlights() {
  document.getElementById('highlights').innerHTML = '';
  document.getElementById('clear-btn').style.display = 'none';
  document.getElementById('results').style.display = 'none';
  document.getElementById('corrected-results').style.display = 'none';
  currentErrors = [];
}

// Initialize
window.onload = function() {
  console.log('Essay Checker loaded');
  const statusDiv = document.getElementById('connection-status');
  statusDiv.innerHTML = '<div style="color: #666; padding: 10px;">Ready to check your essay. Update the WEBHOOK_URL in script.js to match your n8n endpoint.</div>';
};