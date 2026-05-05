const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'admin-billing.html');
let html = fs.readFileSync(filePath, 'utf8');

// Find the invoiceModal start and end
const modalStart = html.indexOf('<div class="modal" id="invoiceModal">');
const modalEndTag = '</div>\r\n\r\n    <!-- Record Payment Modal -->';
let modalEnd = html.indexOf(modalEndTag, modalStart);
if (modalEnd === -1) {
    // try LF only
    const altEnd = '\n    <!-- Record Payment Modal -->';
    modalEnd = html.indexOf(altEnd, modalStart);
    if (modalEnd !== -1) {
        // find the closing </div> before it
        modalEnd = html.lastIndexOf('</div>', modalEnd) + 6;
    }
} else {
    modalEnd = modalEnd + 6; // include </div>
}

console.log('modalStart:', modalStart, 'modalEnd:', modalEnd);
if (modalStart === -1 || modalEnd <= modalStart) {
    console.error('Could not locate invoice modal boundaries');
    process.exit(1);
}

const before = html.slice(0, modalStart);
const after = html.slice(modalEnd);

const newInvoiceModal = `<div class="modal" id="invoiceModal">
        <div class="modal-overlay"></div>
        <div class="modal-container">
            <div class="modal-header">
                <h2 class="modal-title">
                    <i class="fas fa-file-invoice-dollar"></i>
                    Create New Invoice
                </h2>
                <button class="modal-close" id="closeInvoiceModal">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <div class="modal-body">
                <form id="invoiceForm">
                    <!-- Customer Information -->
                    <div class="form-section">
                        <h3 class="form-section-title">Customer Information</h3>
                        <div class="form-row">
                            <div class="form-group">
                                <label for="invCustomerName">Saved Customer</label>
                                <select id="invCustomerName" class="form-control">
                                    <option value="">-- Select saved customer --</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="invCustomClientName">Custom Client Name</label>
                                <input type="text" id="invCustomClientName" class="form-control" placeholder="Type name directly..." autocomplete="off">
                                <small style="color:var(--text-light); font-size:0.78rem; margin-top:2px; display:block;">Auto-fills from saved customer. Edit as needed.</small>
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>Invoice Date *</label>
                                <input type="date" id="invDate" class="form-control" required>
                            </div>
                            <div class="form-group">
                                <label>Due Date *</label>
                                <input type="date" id="invDueDate" class="form-control" required>
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>Invoice Number *</label>
                                <input type="text" id="invNumber" class="form-control" placeholder="Auto-generated" required>
                            </div>
                        </div>
                    </div>

                    <!-- Product Details -->
                    <div class="form-section">
                        <h3 class="form-section-title">Product Details</h3>
                        <div id="invProductItems"></div>
                        <button type="button" class="btn btn-outline" id="invAddProductBtn">
                            <i class="fas fa-plus"></i> Add Product
                        </button>
                    </div>

                    <!-- Tax & Total -->
                    <div class="form-section">
                        <h3 class="form-section-title">Tax &amp; Total</h3>
                        <div class="form-row">
                            <div class="form-group">
                                <label>Apply GST</label>
                                <div class="toggle-switch">
                                    <input type="checkbox" id="invGstToggle" class="toggle-input">
                                    <label for="invGstToggle" class="toggle-label"></label>
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="invGstRate">GST Rate (%)</label>
                                <select id="invGstRate" class="form-control" disabled>
                                    <option value="0">0%</option>
                                    <option value="5">5%</option>
                                    <option value="12">12%</option>
                                    <option value="18" selected>18%</option>
                                    <option value="28">28%</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="invTaxType">Tax Type</label>
                                <select id="invTaxType" class="form-control">
                                    <option value="intra">Intrastate (CGST + SGST)</option>
                                    <option value="inter">Interstate (IGST)</option>
                                </select>
                            </div>
                        </div>
                        <div class="calculation-summary">
                            <div class="calc-row">
                                <span>Subtotal (Taxable Value):</span>
                                <strong id="invSubtotalAmount">&#8377;0.00</strong>
                            </div>
                            <div class="tax-split-rows" id="invTaxSplitRows">
                                <div class="calc-row inv-intra-only">
                                    <span>CGST (<span class="inv-half-gst">0</span>%):</span>
                                    <strong class="inv-cgst-amount">&#8377;0.00</strong>
                                </div>
                                <div class="calc-row inv-intra-only">
                                    <span>SGST (<span class="inv-half-gst">0</span>%):</span>
                                    <strong class="inv-sgst-amount">&#8377;0.00</strong>
                                </div>
                                <div class="calc-row inv-inter-only" style="display:none">
                                    <span>IGST (<span id="invGstPercentage">0</span>%):</span>
                                    <strong id="invGstAmount">&#8377;0.00</strong>
                                </div>
                            </div>
                            <div class="calc-row total">
                                <span>Grand Total:</span>
                                <strong id="invTotalAmount">&#8377;0.00</strong>
                            </div>
                            <div class="calc-row" style="margin-top:10px; align-items:center;">
                                <span>Amount Received (&#8377;):</span>
                                <input type="number" id="invReceivedAmount" class="form-control" style="width:120px; text-align:right; margin:0;" placeholder="0.00" value="0">
                            </div>
                            <div class="calc-row total" style="color:#e74c3c;">
                                <span>Balance Due:</span>
                                <strong id="invBalanceAmount">&#8377;0.00</strong>
                            </div>
                        </div>
                    </div>

                    <!-- Payment Terms -->
                    <div class="form-section">
                        <h3 class="form-section-title">Payment Terms</h3>
                        <div class="form-group">
                            <textarea id="invNotes" class="form-control" rows="3">Payment due within 15 days. Interest @18% pa will be charged on delayed payments.</textarea>
                        </div>
                    </div>

                    <!-- Form Actions -->
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" id="cancelInvoiceBtn">Cancel</button>
                        <button type="button" class="btn btn-primary" id="shareInvoiceWhatsappBtn" style="background:#25D366; color:white;">
                            <i class="fab fa-whatsapp"></i> Share
                        </button>
                        <button type="submit" class="btn btn-primary">
                            <i class="fas fa-print"></i> Create &amp; Print Invoice
                        </button>
                    </div>
                </form>
            </div>
        </div>
    </div>`;

const final = before + newInvoiceModal + after;
fs.writeFileSync(filePath, final);
console.log('Done. Lines:', final.split('\n').length, 'Size:', fs.statSync(filePath).size);
