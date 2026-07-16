// BunkMate Application Logic

document.addEventListener('DOMContentLoaded', () => {
  // DOM Elements
  const conductedInput = document.getElementById('conducted-input');
  const attendedInput = document.getElementById('attended-input');
  const pillBtns = document.querySelectorAll('.pill-btn');
  const resetBtn = document.getElementById('reset-btn');
  const letsGoBtn = document.getElementById('lets-go-btn');
  const calcForm = document.getElementById('calc-form');
  
  const resultsCard = document.getElementById('results-card');
  const resultsPrompt = document.getElementById('results-prompt');
  const resultsContent = document.getElementById('results-content');
  const statusBadge = document.getElementById('status-badge');
  const currentPercentNum = document.getElementById('current-percent-num');
  const radialProgressFill = document.getElementById('radial-progress-fill');
  
  const targetPercentLabel = document.getElementById('target-percentage-label');
  const progressBarCurrent = document.getElementById('progress-bar-current');
  const progressBarTarget = document.getElementById('progress-bar-target');
  
  const recBox = document.getElementById('recommendation-box');
  const recHeading = document.getElementById('recommendation-heading');
  const recDetail = document.getElementById('recommendation-detail');
  
  const validationError = document.getElementById('validation-error');
  const visitorCountEl = document.getElementById('visitor-count');
  const themeToggleBtn = document.getElementById('theme-toggle-btn');

  // App State
  let targetPercentage = 75; // Default target
  let hasShownResults = false;
  let isIncrementing = false;

  // Initialize Theme
  const savedTheme = localStorage.getItem('bunkmate-theme') || 'dark-theme';
  document.body.className = savedTheme;

  // Theme Toggle Event
  themeToggleBtn.addEventListener('click', () => {
    if (document.body.classList.contains('dark-theme')) {
      document.body.classList.remove('dark-theme');
      document.body.classList.add('light-theme');
      localStorage.setItem('bunkmate-theme', 'light-theme');
    } else {
      document.body.classList.remove('light-theme');
      document.body.classList.add('dark-theme');
      localStorage.setItem('bunkmate-theme', 'dark-theme');
    }
  });

  // Target Pill Selector Logic
  pillBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      // Remove selected class from all and set aria-checked false
      pillBtns.forEach(p => {
        p.classList.remove('selected');
        p.setAttribute('aria-checked', 'false');
      });
      
      // Add selected class to clicked and set aria-checked true
      btn.classList.add('selected');
      btn.setAttribute('aria-checked', 'true');
      
      // Update state
      targetPercentage = parseInt(btn.dataset.value, 10);
      
      // Trigger Live Calculation
      calculateAttendance();
    });
  });

  // Fetch initial visitor counter
  fetchVisitorCount();

  // Input Listeners for Live Calculation
  conductedInput.addEventListener('input', calculateAttendance);
  attendedInput.addEventListener('input', calculateAttendance);

  // Form Submit / "Let's Go" Click
  calcForm.addEventListener('submit', (e) => {
    e.preventDefault();
    
    // Perform calculation
    const isValid = calculateAttendance();
    
    if (isValid) {
      // Scroll and reveal results section
      revealResults();
      // Increment visitor counter
      incrementVisitorCount();
    }
  });

  // Reset Button Logic
  resetBtn.addEventListener('click', () => {
    conductedInput.value = '';
    attendedInput.value = '';
    validationError.style.display = 'none';
    
    // Hide results panel on mobile resetting
    resultsCard.classList.remove('show');
    resultsPrompt.classList.remove('hidden');
    resultsContent.classList.add('hidden');
    statusBadge.style.display = 'none';
    
    hasShownResults = false;
    
    // Reset selected pill to default 75%
    pillBtns.forEach(p => {
      if (p.dataset.value === '75') {
        p.classList.add('selected');
        p.setAttribute('aria-checked', 'true');
      } else {
        p.classList.remove('selected');
        p.setAttribute('aria-checked', 'false');
      }
    });
    targetPercentage = 75;
  });

  // Core Calculation Function
  function calculateAttendance() {
    const conductedVal = conductedInput.value.trim();
    const attendedVal = attendedInput.value.trim();

    // Check if empty
    if (!conductedVal || !attendedVal) {
      showPromptState();
      return false;
    }

    const conducted = Number(conductedVal);
    const attended = Number(attendedVal);

    // Validation 1: Conducted must be > 0
    if (conducted === 0) {
      showValidationError("Conducted classes cannot be 0.");
      showPromptState();
      return false;
    }

    // Validation 2: Whole numbers >= 0
    if (!Number.isInteger(conducted) || !Number.isInteger(attended) || conducted < 0 || attended < 0) {
      showValidationError("Class counts must be whole numbers ≥ 0.");
      showPromptState();
      return false;
    }

    // Validation 3: Attended cannot exceed conducted
    if (attended > conducted) {
      showValidationError("Attended classes cannot exceed conducted classes.");
      showPromptState();
      return false;
    }

    // Clear previous errors if inputs are valid
    validationError.style.display = 'none';

    // Show Results Card content
    resultsPrompt.classList.add('hidden');
    resultsContent.classList.remove('hidden');
    statusBadge.style.display = 'inline-block';

    // Calculations
    const currentPercent = (attended / conducted) * 100;
    
    // Animate the percentage count
    animatePercent(currentPercent);

    // Update Radial SVG gauge
    updateRadialGauge(currentPercent);

    // Update Progress Bar
    updateProgressBar(currentPercent, targetPercentage);

    // Update Recommendation Details
    updateRecommendation(currentPercent, conducted, attended, targetPercentage);

    return true;
  }

  // Animation for Percentage Counter
  let animationFrameId = null;
  function animatePercent(targetVal) {
    if (animationFrameId) {
      cancelAnimationFrame(animationFrameId);
    }

    const duration = 850; // ms
    const startTime = performance.now();
    const startVal = parseFloat(currentPercentNum.textContent) || 0;

    function step(currentTime) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // Easing out quadratic
      const easeProgress = progress * (2 - progress);
      const currentVal = startVal + easeProgress * (targetVal - startVal);
      
      currentPercentNum.textContent = currentVal.toFixed(1);

      if (progress < 1) {
        animationFrameId = requestAnimationFrame(step);
      } else {
        currentPercentNum.textContent = targetVal.toFixed(1);
      }
    }

    animationFrameId = requestAnimationFrame(step);
  }

  // Update SVG Circle Offset & Colors
  function updateRadialGauge(percent) {
    const radius = 42;
    const circumference = 2 * Math.PI * radius; // ~263.89
    const offset = circumference - (Math.min(percent, 100) / 100) * circumference;
    radialProgressFill.style.strokeDashoffset = offset;

    // Set colors based on comparison to target
    const status = getStatusZone(percent, targetPercentage);
    
    // Remove old classes and apply current status colors
    radialProgressFill.style.stroke = `var(--color-${status})`;
  }

  // Determine Status Zone
  function getStatusZone(current, target) {
    if (current < target) {
      return 'danger';
    } else if (current >= target && current < target + 5) {
      return 'borderline';
    } else {
      return 'safe';
    }
  }

  // Update Mini Progress Bar
  function updateProgressBar(current, target) {
    targetPercentLabel.textContent = `Target: ${target}%`;
    
    // Set position of target vertical line
    progressBarTarget.style.left = `${target}%`;
    
    // Set width and color of current fill
    const fillPercent = Math.min(current, 100);
    progressBarCurrent.style.width = `${fillPercent}%`;
    
    const status = getStatusZone(current, target);
    progressBarCurrent.style.backgroundColor = `var(--color-${status})`;
    progressBarCurrent.style.boxShadow = `0 0 8px var(--color-${status}-glow)`;
  }

  // Update Recommendation Text Block
  function updateRecommendation(current, conducted, attended, target) {
    const status = getStatusZone(current, target);
    
    // Reset classes
    statusBadge.className = 'status-badge';
    recBox.className = 'recommendation-box';

    // Set status badge and box style
    if (status === 'safe') {
      statusBadge.textContent = 'Safe Zone';
      statusBadge.classList.add('status-safe');
      recBox.classList.add('rec-safe');
    } else if (status === 'borderline') {
      statusBadge.textContent = 'Borderline';
      statusBadge.classList.add('status-borderline');
      recBox.classList.add('rec-borderline');
    } else {
      statusBadge.textContent = 'At Risk';
      statusBadge.classList.add('status-danger');
      recBox.classList.add('rec-danger');
    }

    const targetDecimal = target / 100;

    if (current >= target) {
      // Calculate bunkable
      // Formula: floor( (attended / targetDecimal) - conducted )
      const bunkable = Math.floor((attended / targetDecimal) - conducted);
      const safeBunks = Math.max(0, bunkable);

      recHeading.textContent = 'You are in the Safe Zone!';
      if (safeBunks > 0) {
        recDetail.innerHTML = `You can safely skip (bunk) up to <strong>${safeBunks}</strong> more classes and still maintain your target attendance of <strong>${target}%</strong>.`;
      } else {
        recDetail.innerHTML = `You are exactly at or just above your target. You <strong>cannot bunk any classes</strong> right now without falling below <strong>${target}%</strong>.`;
      }
    } else {
      // Below target percentage
      if (target === 100) {
        // Impossibility edge case
        recHeading.textContent = 'Target Unachievable';
        const missed = conducted - attended;
        recDetail.innerHTML = `Since you have already missed <strong>${missed}</strong> class${missed > 1 ? 'es' : ''}, it is mathematically <strong>impossible to reach 100% attendance</strong>. We recommend targeting a realistic threshold like 75% or 80%.`;
      } else {
        // Calculate consecutive classes needed
        // Formula: ceil( ((targetDecimal * conducted) - attended) / (1 - targetDecimal) )
        const needed = Math.ceil(((targetDecimal * conducted) - attended) / (1 - targetDecimal));
        
        recHeading.textContent = 'Action Required';
        recDetail.innerHTML = `You need to attend the next <strong>${needed}</strong> classes consecutively (with no skips) to raise your attendance back to <strong>${target}%</strong>.`;
      }
    }
  }

  // Display Helper States
  function showPromptState() {
    resultsPrompt.classList.remove('hidden');
    resultsContent.classList.add('hidden');
    statusBadge.style.display = 'none';
  }

  function showValidationError(message) {
    validationError.textContent = message;
    validationError.style.display = 'block';
  }

  // Reveal results card on mobile
  function revealResults() {
    if (!hasShownResults) {
      resultsCard.classList.add('show');
      hasShownResults = true;
    }
    // Smooth scroll to results
    resultsCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // VISITOR COUNTER API INTERACTIONS
  
  // 1. Get current count
  function fetchVisitorCount() {
    fetch('/api/counter')
      .then(res => res.json())
      .then(data => {
        if (data && typeof data.count === 'number') {
          visitorCountEl.textContent = formatCount(data.count);
        } else {
          visitorCountEl.textContent = '1,240+'; // Fallback
        }
      })
      .catch(err => {
        console.error('Error fetching visitor counter:', err);
        visitorCountEl.textContent = '1,240+'; // Fallback
      });
  }

  // 2. Increment visitor count
  function incrementVisitorCount() {
    // Check local sessionStorage and in-progress flag to avoid redundant server hits in the same session
    if (isIncrementing || sessionStorage.getItem('bunkmate_counted') === 'true') {
      return;
    }
    isIncrementing = true;

    fetch('/api/counter/increment', { method: 'POST' })
      .then(res => res.json())
      .then(data => {
        isIncrementing = false;
        if (data && typeof data.count === 'number') {
          visitorCountEl.textContent = formatCount(data.count);
          // Set local session flag so we don't post again in the same tab session
          sessionStorage.setItem('bunkmate_counted', 'true');
        }
      })
      .catch(err => {
        isIncrementing = false;
        console.error('Error incrementing visitor counter:', err);
      });
  }

  // Simple number formatter (e.g. 1240 -> "1,240")
  function formatCount(num) {
    return new Intl.NumberFormat().format(num);
  }
});
